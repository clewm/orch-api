import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api, Protocol, PROTO_PATH, PROTO_LABEL, buildBody, getApiBaseUrl } from '../api';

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
        <h2 className="text-xl font-semibold tracking-tight">{t('nav.apiKey')}</h2>
        <div className="flex gap-1 p-1 rounded-xl api-tab-container">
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
          {t('settings.localKeyHint')}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button className="btn-primary" onClick={save} disabled={!dirty}>
          {t('settings.save')}
        </button>
        {savedTick && <span className="text-neutral-600 text-sm">✓ {t('settings.saved')}</span>}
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

  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${PROTO_PATH[proto]}`;
  const body = useMemo(() => buildBody(proto, '你好!', stream), [proto, stream]);
  const bodyStr = JSON.stringify(body, null, 2);

  const snippet = useMemo(() => {
    if (lang === 'curl') return curlSnippet(url, k, body);
    return pythonSnippet(proto, baseUrl, k, stream);
  }, [lang, proto, url, k, baseUrl, stream, body]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b proto-card-header">
        <div className="flex items-center gap-3 min-w-0">
          <ProtoBadge proto={proto} />
          <div className="min-w-0">
            <div className="text-sm font-medium truncate">{PROTO_LABEL[proto]}</div>
            <div className="text-xs text-muted font-mono truncate">{url}</div>
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <ModeToggle stream={stream} setStream={setStream} />
          <div className="flex gap-1 p-1 rounded-lg code-tabs">
            <MiniTab active={lang === 'curl'} onClick={() => setLang('curl')}>curl</MiniTab>
            <MiniTab active={lang === 'python'} onClick={() => setLang('python')}>python</MiniTab>
          </div>
        </div>
      </div>

      <div className="relative">
        <pre className="text-[12px] leading-relaxed font-mono p-5 overflow-x-auto whitespace-pre code-block">
{snippet}
        </pre>
        <button
          onClick={copy}
          className="absolute top-3 right-3 px-2 py-1 rounded-md code-copy-btn text-xs transition"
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
  const [model, setModel] = useState('');
  const [modelInput, setModelInput] = useState('');
  const [useCustomModel, setUseCustomModel] = useState(false);
  const [virtualModels, setVirtualModels] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [raw, setRaw] = useState<string[]>([]);
  const [resp, setResp] = useState<{ status: number; body: string } | null>(null);
  const [running, setRunning] = useState(false);
  const abortRef = useRef<null | (() => void)>(null);

  // 加载虚拟模型列表
  useEffect(() => {
    api.listModelGroups().then((groups) => {
      const models = groups.map((g) => g.virtualModel).filter(Boolean);
      setVirtualModels(models);
      if (models.length > 0 && !model) {
        setModel(models[0]);
      }
    }).catch(() => {});
  }, []);

  const selectedModel = useCustomModel ? modelInput : model;

  const send = async () => {
    if (!selectedModel) return;

    setText('');
    setRaw([]);
    setResp(null);
    setRunning(true);

    // 创建带模型的请求
    const makeBody = (p: string, m: string) => {
      const base = buildBody(proto, p, stream);
      return { ...base, model: m };
    };

    if (stream) {
      abortRef.current = api.callStreamWithModel(
        proto,
        prompt,
        selectedModel,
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
        const r = await api.callWithModel(proto, prompt, selectedModel, k);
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
          <div className="flex gap-1 p-1 rounded-lg playground-tab">
            <MiniTab active={proto === 'openai'} onClick={() => setProto('openai')}>OpenAI Chat</MiniTab>
            <MiniTab active={proto === 'anthropic'} onClick={() => setProto('anthropic')}>Anthropic</MiniTab>
            <MiniTab active={proto === 'responses'} onClick={() => setProto('responses')}>Responses</MiniTab>
          </div>
          <ModeToggle stream={stream} setStream={setStream} />
          <div className="ml-auto flex gap-2">
            {running ? (
              <button className="btn-danger" onClick={stop}>{t('settings.stop')}</button>
            ) : (
              <button className="btn-primary" onClick={send} disabled={!k || !selectedModel}>{t('settings.send')}</button>
            )}
          </div>
        </div>

        {/* 模型选择器 */}
        <div className="flex items-center gap-3">
          <div className="text-xs text-muted whitespace-nowrap">模型:</div>
          <div className="flex items-center gap-2 flex-1">
            {/* 预设模型选择 */}
            <select
              value={useCustomModel ? '' : model}
              onChange={(e) => {
                setModel(e.target.value);
                setUseCustomModel(false);
              }}
              disabled={virtualModels.length === 0}
              className="input text-sm py-1.5 min-w-[140px]"
            >
              {virtualModels.length === 0 ? (
                <option value="">暂无虚拟模型</option>
              ) : (
                <>
                  <option value="">选择虚拟模型...</option>
                  {virtualModels.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </>
              )}
            </select>

            {/* 分隔符 */}
            <span className="text-neutral-600">/</span>

            {/* 自定义输入 */}
            <input
              type="text"
              value={modelInput}
              onChange={(e) => {
                setModelInput(e.target.value);
                setUseCustomModel(true);
              }}
              placeholder="或输入虚拟模型名称"
              className="input text-sm py-1.5 flex-1 min-w-[180px]"
            />
          </div>
          {selectedModel && (
            <span className="text-xs text-emerald-400 whitespace-nowrap">
              实际: {selectedModel}
            </span>
          )}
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
          <div className="font-mono text-sm whitespace-pre-wrap leading-relaxed">
            {text}
            {running && <span className="inline-block w-2 h-4 bg-neutral-400 ml-0.5 animate-pulse align-middle" />}
          </div>
        </div>
      )}

      {raw.length > 0 && (
        <div className="card overflow-hidden">
          <div className="px-5 py-3 border-b raw-output flex items-center gap-2">
            <span className="label">{t('settings.rawSse')}</span>
            <span className="badge-muted">{raw.length}</span>
          </div>
          <div className="max-h-[320px] overflow-auto p-4 space-y-2">
            {raw.map((b, i) => (
              <pre key={i} className="text-[11px] font-mono whitespace-pre-wrap break-words raw-line pb-2 last:border-0">{b}</pre>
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
          <pre className="text-xs font-mono whitespace-pre-wrap break-words max-h-[420px] overflow-auto">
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

function pythonSnippet(proto: Protocol, baseUrl: string, key: string, stream: boolean): string {
  if (proto === 'openai') {
    return `from openai import OpenAI
client = OpenAI(api_key="${key}", base_url="${baseUrl}/v1")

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
client = anthropic.Anthropic(api_key="${key}", base_url="${baseUrl}")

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
client = OpenAI(api_key="${key}", base_url="${baseUrl}/v1")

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
      className={`px-3.5 py-1.5 rounded-lg text-sm transition ${active ? 'api-tab-active' : 'api-tab-inactive'}`}
    >{children}</button>
    );
}

function MiniTab({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`px-2.5 py-1 rounded-md text-xs transition ${active ? 'code-tab-active' : 'code-tab-inactive'}`}
    >{children}</button>
  );
}

function ModeToggle({ stream, setStream }: { stream: boolean; setStream: (b: boolean) => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex gap-1 p-1 rounded-lg code-tabs">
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
      className="px-3 rounded-xl border border-neutral-200 bg-neutral-50 hover:bg-white text-neutral-500 hover:text-neutral-700 transition"
    >{children}</button>
  );
}

function ProtoBadge({ proto }: { proto: Protocol }) {
  return (
    <span className="px-2 py-1 rounded-md border text-[10px] font-mono tracking-wider proto-badge">
      {proto === 'openai' ? 'CHAT' : proto === 'anthropic' ? 'CLAUDE' : 'RESPONSES'}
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
