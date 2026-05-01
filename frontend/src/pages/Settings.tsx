import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api, Protocol, PROTO_PATH, PROTO_LABEL, buildBody } from '../api';

type Tab = 'main' | 'play';

export default function SettingsPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('main');
  const [key, setKey] = useState('');
  const [port, setPort] = useState(3000);
  const [origKey, setOrigKey] = useState('');

  useEffect(() => {
    api.getConfig().then((c) => {
      setKey(c.localApiKey);
      setOrigKey(c.localApiKey);
      setPort(c.port);
    });
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold tracking-tight">{t('nav.settings')}</h2>
        <div className="flex gap-1 p-1 rounded-xl bg-white/[0.03] border border-border/60">
          <TabBtn active={tab === 'main'} onClick={() => setTab('main')}>
            {t('settings.tabAuth')}
          </TabBtn>
          <TabBtn active={tab === 'play'} onClick={() => setTab('play')}>
            {t('settings.tabPlay')}
          </TabBtn>
        </div>
      </div>

      {tab === 'main' && (
        <div className="space-y-5">
          <AuthPanel
            k={key}
            setK={setKey}
            port={port}
            dirty={key !== origKey}
            onSaved={() => setOrigKey(key)}
          />
          <ApiReference k={key} port={port} />
        </div>
      )}
      {tab === 'play' && <Playground k={key} />}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────
// Local key panel
// ─────────────────────────────────────────────────────────────────
function AuthPanel({
  k, setK, port, dirty, onSaved,
}: { k: string; setK: (s: string) => void; port: number; dirty: boolean; onSaved: () => void }) {
  const { t } = useTranslation();
  const [savedTick, setSavedTick] = useState(false);
  const [copied, setCopied] = useState(false);
  const [generating, setGenerating] = useState(false);

  const generate = () => {
    setGenerating(true);
    const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    let out = 'sk-local-';
    for (let i = 0; i < 32; i++) out += chars[Math.floor(Math.random() * chars.length)];
    setK(out);
    setTimeout(() => setGenerating(false), 500);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(k);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  const save = async () => {
    await api.setConfig({ localApiKey: k });
    setSavedTick(true);
    onSaved();
    setTimeout(() => setSavedTick(false), 1500);
  };

  return (
    <div className="card p-6 space-y-5 max-w-2xl">
      <div className="space-y-1.5">
        <div className="label">{t('settings.localKey')}</div>
        <div className="flex gap-2">
          <input
            className="input font-mono flex-1"
            value={k}
            onChange={(e) => setK(e.target.value)}
            spellCheck={false}
          />
          <IconBtn onClick={generate} title={t('settings.generate')}>
            {generating ? <SpinningRefreshIcon /> : <RefreshIcon />}
          </IconBtn>
          <IconBtn onClick={copy} title={t('settings.copy')}>
            {copied ? <CheckIcon /> : <CopyIcon />}
          </IconBtn>
        </div>
        <div className="text-xs text-muted">
          {t('settings.localKeyHint', { port })}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button className="btn-primary" onClick={save} disabled={!dirty}>
          {t('settings.save')}
        </button>
        {savedTick && <span className="text-emerald-300 text-sm">✓ {t('settings.saved')}</span>}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────
// API reference: 3 protocol cards with curl + python examples
// ─────────────────────────────────────────────────────────────────
function ApiReference({ k, port }: { k: string; port: number }) {
  const protos: Protocol[] = ['openai', 'anthropic', 'responses'];
  return (
    <div className="space-y-5">
      {protos.map((p) => (
        <ProtoCard key={p} proto={p} k={k} port={port} />
      ))}
    </div>
  );
}

function ProtoCard({ proto, k, port }: { proto: Protocol; k: string; port: number }) {
  const { t } = useTranslation();
  const [stream, setStream] = useState(true);
  const [lang, setLang] = useState<'curl' | 'python'>('curl');
  const [copied, setCopied] = useState(false);

  const url = `http://localhost:${port}${PROTO_PATH[proto]}`;
  const body = useMemo(() => buildBody(proto, '你好!', stream), [proto, stream]);
  const bodyStr = JSON.stringify(body, null, 2);

  const snippet = useMemo(() => {
    if (lang === 'curl') return curlSnippet(url, k, body);
    return pythonSnippet(proto, port, k, stream);
  }, [lang, proto, url, k, port, stream, body]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border/60">
        <div className="flex items-center gap-3 min-w-0">
          <ProtoBadge proto={proto} />
          <div className="min-w-0">
            <div className="text-sm font-medium truncate">{PROTO_LABEL[proto]}</div>
            <div className="text-xs text-muted font-mono truncate">{url}</div>
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <ModeToggle stream={stream} setStream={setStream} />
          <div className="flex gap-1 p-1 rounded-lg bg-white/[0.03] border border-border/60">
            <MiniTab active={lang === 'curl'} onClick={() => setLang('curl')}>curl</MiniTab>
            <MiniTab active={lang === 'python'} onClick={() => setLang('python')}>python</MiniTab>
          </div>
        </div>
      </div>

      <div className="relative">
        <pre className="text-[12px] leading-relaxed font-mono p-5 overflow-x-auto whitespace-pre text-text/90 bg-black/20">
{snippet}
        </pre>
        <button
          onClick={copy}
          className="absolute top-3 right-3 px-2 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-xs text-muted hover:text-text transition"
        >
          {copied ? `✓ ${t('settings.copied')}` : t('settings.copy')}
        </button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────
// Playground (the ex-Test page, now embedded in Settings)
// ─────────────────────────────────────────────────────────────────
function Playground({ k }: { k: string }) {
  const { t } = useTranslation();
  const [proto, setProto] = useState<Protocol>('openai');
  const [stream, setStream] = useState(true);
  const [prompt, setPrompt] = useState('Hello! Who are you?');
  const [text, setText] = useState('');
  const [raw, setRaw] = useState<string[]>([]);
  const [resp, setResp] = useState<{ status: number; body: string } | null>(null);
  const [running, setRunning] = useState(false);
  const abortRef = useRef<null | (() => void)>(null);

  const send = async () => {
    setText('');
    setRaw([]);
    setResp(null);
    setRunning(true);

    if (stream) {
      abortRef.current = api.callStream(
        proto,
        prompt,
        k,
        (chunk) => setText((prev) => prev + chunk),
        (rawBlock) => setRaw((prev) => [...prev, rawBlock]),
        (err) => {
          if (err) setResp({ status: 0, body: err });
          setRunning(false);
          abortRef.current = null;
        },
      );
    } else {
      try {
        const r = await api.call(proto, prompt, k);
        setResp(r);
        setText(extractAssistantTextFromJson(proto, r.body));
      } catch (e: any) {
        setResp({ status: 0, body: String(e) });
      } finally {
        setRunning(false);
      }
    }
  };

  const stop = () => {
    abortRef.current?.();
    abortRef.current = null;
    setRunning(false);
  };

  return (
    <div className="space-y-5">
      <div className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex gap-1 p-1 rounded-lg bg-white/[0.03] border border-border/60">
            <MiniTab active={proto === 'openai'} onClick={() => setProto('openai')}>OpenAI Chat</MiniTab>
            <MiniTab active={proto === 'anthropic'} onClick={() => setProto('anthropic')}>Anthropic</MiniTab>
            <MiniTab active={proto === 'responses'} onClick={() => setProto('responses')}>Responses</MiniTab>
          </div>
          <ModeToggle stream={stream} setStream={setStream} />
          <div className="ml-auto flex gap-2">
            {running ? (
              <button className="btn-danger" onClick={stop}>{t('settings.stop')}</button>
            ) : (
              <button className="btn-primary" onClick={send} disabled={!k}>{t('settings.send')}</button>
            )}
          </div>
        </div>

        <textarea
          className="input min-h-[110px] font-mono text-sm"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={t('settings.prompt')}
        />
      </div>

      {(text || running) && (
        <div className="card p-5">
          <div className="label mb-2">{t('settings.parsedText')}</div>
          <div className="font-mono text-sm whitespace-pre-wrap text-text/90 leading-relaxed">
            {text}
            {running && <span className="inline-block w-2 h-4 bg-accent ml-0.5 animate-pulse align-middle" />}
          </div>
        </div>
      )}

      {raw.length > 0 && (
        <div className="card overflow-hidden">
          <div className="px-5 py-3 border-b border-border/60 flex items-center gap-2">
            <span className="label">{t('settings.rawSse')}</span>
            <span className="badge-muted">{raw.length}</span>
          </div>
          <div className="max-h-[320px] overflow-auto p-4 space-y-2">
            {raw.map((b, i) => (
              <pre key={i} className="text-[11px] font-mono text-text/60 whitespace-pre-wrap break-words border-b border-border/30 pb-2 last:border-0">{b}</pre>
            ))}
          </div>
        </div>
      )}

      {resp && (
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-3">
            <span className="label">{t('settings.response')}</span>
            <span className={resp.status >= 200 && resp.status < 300 ? 'badge-ok' : 'badge-fail'}>
              {resp.status || 'ERR'}
            </span>
          </div>
          <pre className="text-xs font-mono whitespace-pre-wrap break-words text-text/90 max-h-[420px] overflow-auto">
{tryPretty(resp.body)}
          </pre>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────
// Snippets
// ─────────────────────────────────────────────────────────────────
function curlSnippet(url: string, key: string, body: any): string {
  const json = JSON.stringify(body);
  return `curl -X POST ${url} \\
  -H "Authorization: Bearer ${key}" \\
  -H "Content-Type: application/json" \\
  ${body.stream ? '-N \\\n  ' : ''}-d '${json.replace(/'/g, "'\\''")}'`;
}

function pythonSnippet(proto: Protocol, port: number, key: string, stream: boolean): string {
  if (proto === 'openai') {
    return `from openai import OpenAI
client = OpenAI(api_key="${key}", base_url="http://localhost:${port}/v1")

resp = client.chat.completions.create(
    model="auto",
    messages=[{"role": "user", "content": "你好!"}],${stream ? '\n    stream=True,' : ''}
)
${stream
  ? `for chunk in resp:
    delta = chunk.choices[0].delta.content or ""
    print(delta, end="", flush=True)`
  : `print(resp.choices[0].message.content)`}`;
  }

  if (proto === 'anthropic') {
    return `import anthropic
client = anthropic.Anthropic(api_key="${key}", base_url="http://localhost:${port}")

${stream
  ? `with client.messages.stream(
    model="auto",
    max_tokens=1024,
    messages=[{"role": "user", "content": "你好!"}],
) as stream:
    for text in stream.text_stream:
        print(text, end="", flush=True)`
  : `msg = client.messages.create(
    model="auto",
    max_tokens=1024,
    messages=[{"role": "user", "content": "你好!"}],
)
print(msg.content[0].text)`}`;
  }

  // responses
  return `from openai import OpenAI
client = OpenAI(api_key="${key}", base_url="http://localhost:${port}/v1")

resp = client.responses.create(
    model="auto",
    input="你好!",${stream ? '\n    stream=True,' : ''}
)
${stream
  ? `for event in resp:
    if event.type == "response.output_text.delta":
        print(event.delta, end="", flush=True)`
  : `print(resp.output[0].content[0].text)`}`;
}

function tryPretty(s: string) {
  try { return JSON.stringify(JSON.parse(s), null, 2); } catch { return s; }
}

function extractAssistantTextFromJson(proto: Protocol, body: string): string {
  try {
    const j = JSON.parse(body);
    if (proto === 'openai') return j?.choices?.[0]?.message?.content ?? '';
    if (proto === 'anthropic') {
      return ((j?.content || []) as any[]).filter((c) => c.type === 'text').map((c) => c.text).join('');
    }
    const out = j?.output;
    if (!Array.isArray(out)) return '';
    const parts: string[] = [];
    for (const it of out) {
      if (it?.type === 'message' && Array.isArray(it.content)) {
        for (const c of it.content) {
          if (c?.type === 'output_text') parts.push(c.text || '');
        }
      }
    }
    return parts.join('');
  } catch { return ''; }
}

// ─────────────────────────────────────────────────────────────────
// UI bits
// ─────────────────────────────────────────────────────────────────
function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={
        'px-3.5 py-1.5 rounded-lg text-sm transition ' +
        (active ? 'bg-white/[0.08] text-text shadow-sm' : 'text-muted hover:text-text')
      }
    >{children}</button>
  );
}

function MiniTab({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={
        'px-2.5 py-1 rounded-md text-xs transition ' +
        (active ? 'bg-white/[0.08] text-text' : 'text-muted hover:text-text')
      }
    >{children}</button>
  );
}

function ModeToggle({ stream, setStream }: { stream: boolean; setStream: (b: boolean) => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex gap-1 p-1 rounded-lg bg-white/[0.03] border border-border/60">
      <MiniTab active={stream} onClick={() => setStream(true)}>{t('settings.stream')}</MiniTab>
      <MiniTab active={!stream} onClick={() => setStream(false)}>{t('settings.nonStream')}</MiniTab>
    </div>
  );
}

function IconBtn({ onClick, title, children }: { onClick: () => void; title: string; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className="px-3 rounded-xl border border-border/60 bg-white/[0.03] hover:bg-white/[0.07] text-muted hover:text-text transition"
    >{children}</button>
  );
}

function ProtoBadge({ proto }: { proto: Protocol }) {
  const cls =
    proto === 'openai'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
      : proto === 'anthropic'
      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
      : 'bg-violet-500/15 text-violet-300 border-violet-500/30';
  const label = proto === 'openai' ? 'CHAT' : proto === 'anthropic' ? 'CLAUDE' : 'RESPONSES';
  return (
    <span className={'px-2 py-1 rounded-md border text-[10px] font-mono tracking-wider ' + cls}>
      {label}
    </span>
  );
}

const CopyIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);
const CheckIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);
const RefreshIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 2v6h-6" />
    <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
    <path d="M3 22v-6h6" />
    <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
  </svg>
);

const SpinningRefreshIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="animate-spin">
    <path d="M21 2v6h-6" />
    <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
    <path d="M3 22v-6h6" />
    <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
  </svg>
);
