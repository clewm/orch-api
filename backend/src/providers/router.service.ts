import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import axios, { AxiosError } from 'axios';
import { ConfigService, ProviderConfig } from '../config/config.service';
import { LogService, LogEntry, LogAttempt } from '../logs/log.service';
import { HealthService } from '../health/health.service';
import { RetryStrategyService } from '../health/retry-strategy.service';
import { Transform } from 'stream';
import type { Response as ExpressResponse } from 'express';

export type Format = 'openai' | 'anthropic' | 'responses';

export interface RouteRequest {
  format: Format; // input format the user used
  body: any;
  endpoint: string; // for logs
}

export interface RouteResult {
  status: number;
  data: any;
  provider?: string;
  model?: string;
}

/**
 * Picks providers by priority and falls back across them on failure.
 * Translates between the three supported shapes:
 *   - openai     : POST /v1/chat/completions
 *   - anthropic  : POST /v1/messages
 *   - responses  : POST /v1/responses (OpenAI's new Responses API)
 */
@Injectable()
export class RouterService {
  private readonly log = new Logger('RouterService');

  constructor(
    private readonly cfg: ConfigService,
    private readonly logs: LogService,
    @Inject(forwardRef(() => HealthService))
    private readonly healthService: HealthService,
    @Inject(forwardRef(() => RetryStrategyService))
    private readonly retryStrategy: RetryStrategyService,
  ) {}

  // ──────────────── non-streaming ────────────────
  async route(req: RouteRequest): Promise<RouteResult> {
    const all = this.activeProviders();
    if (all.length === 0) throw new Error('no providers configured');

    const start = Date.now();
    const attempts: LogAttempt[] = [];
    let lastError: any;

    for (const p of all) {
      const t0 = Date.now();
      const model = pickModel(p, req.body);

      // 使用重试策略执行请求
      const retryResult = await this.retryStrategy.executeWithRetry(
        async () => {
          return this.callProvider(p, req.format, req.body, model);
        },
        {
          providerId: p.id,
          onRetry: (attempt, delay) => {
            this.log.warn(`Retrying provider ${p.name}, attempt ${attempt}, delay ${Math.round(delay)}ms`);
          },
        },
      );

      if (retryResult.success && retryResult.data) {
        const res = retryResult.data;
        const usage = extractUsage(p.type as Format, res.data);
        const totalMs = Date.now() - t0;

        attempts.push({
          provider: p.name,
          ok: true,
          status: res.status,
          ms: totalMs,
          inputTokens: usage.input,
          outputTokens: usage.output,
        });

        // 记录成功到健康服务
        if (this.cfg.isStabilityEnabled()) {
          this.healthService.recordSuccess(p.id, totalMs);
        }

        this.logs.push(makeLog(req, p.name, model, attempts, true, res.status, Date.now() - start));
        return { status: res.status, data: res.data, provider: p.name, model };
      } else {
        const err = retryResult.error;
        const status = err?.response?.status ?? 0;
        const msg = err?.response?.data?.error?.message || err?.message || String(err);
        const totalMs = Date.now() - t0;

        this.log.warn(`provider ${p.name} failed after ${retryResult.attempts} attempts (${status}): ${msg}`);
        attempts.push({ provider: p.name, ok: false, status, error: msg, ms: totalMs });
        lastError = err;

        // 记录失败到健康服务
        if (this.cfg.isStabilityEnabled()) {
          this.healthService.recordFailure(p.id, totalMs);
        }
      }
    }

    this.logs.push(makeLog(req, undefined, undefined, attempts, false, 502, Date.now() - start));
    const e: any = new Error('all providers failed: ' + (lastError?.message || ''));
    e.status = 502;
    e.attempts = attempts;
    throw e;
  }

  // ──────────────── streaming ────────────────
  async routeStream(req: RouteRequest, res: ExpressResponse): Promise<void> {
    const all = this.activeProviders();
    if (all.length === 0) {
      res.status(502).json({ error: { message: 'no providers configured' } });
      return;
    }

    const start = Date.now();
    const attempts: LogAttempt[] = [];
    let streamUsage: { input?: number; output?: number } | undefined;

    for (const p of all) {
      const t0 = Date.now();
      const model = pickModel(p, req.body);

      try {
        await this.streamProvider(p, req.format, req.body, model, res, (usage) => {
          streamUsage = usage;
        });

        const totalMs = Date.now() - t0;
        attempts.push({
          provider: p.name,
          ok: true,
          status: 200,
          ms: totalMs,
          inputTokens: streamUsage?.input,
          outputTokens: streamUsage?.output,
        });

        // 记录成功到健康服务
        if (this.cfg.isStabilityEnabled()) {
          this.healthService.recordSuccess(p.id, totalMs);
        }

        this.logs.push(makeLog(req, p.name, model, attempts, true, 200, Date.now() - start));
        return;
      } catch (err: any) {
        const status = err?.response?.status ?? 0;
        const msg = err?.message || String(err);
        const totalMs = Date.now() - t0;

        this.log.warn(`provider ${p.name} stream failed (${status}): ${msg}`);
        attempts.push({ provider: p.name, ok: false, status, error: msg, ms: totalMs });

        // 记录失败到健康服务
        if (this.cfg.isStabilityEnabled()) {
          this.healthService.recordFailure(p.id, totalMs);
        }

        if (res.headersSent) {
          this.log.warn(`headers sent by ${p.name}, aborting fallback`);
          return;
        }
      }
    }

    if (!res.headersSent) {
      res.status(502).json({ error: { message: 'all providers failed', attempts } });
    }
    this.logs.push(makeLog(req, undefined, undefined, attempts, false, 502, Date.now() - start));
  }

  // ──────────────── internals ────────────────
  private activeProviders(): ProviderConfig[] {
    return this.cfg
      .getProviders()
      .filter((p) => p.enabled !== false && p.baseUrl && p.apiKey)
      .filter((p) => {
        // 稳定性功能：检查 Provider 是否可路由
        if (this.cfg.isStabilityEnabled() && this.healthService) {
          return this.healthService.isProviderEligible(p.id);
        }
        return true;
      });
  }

  private async callProvider(
    p: ProviderConfig,
    inputFormat: Format,
    body: any,
    model: string,
  ): Promise<{ status: number; data: any }> {
    const providerType = (p.type || 'openai') as Format;
    const norm = parseRequest(inputFormat, body);
    norm.model = model;
    norm.stream = false;
    const upstreamBody = buildRequest(providerType, norm);

    const url = joinUrl(p.baseUrl, providerEndpointPath(providerType));
    const headers = providerHeaders(providerType, p.apiKey);

    const res = await axios.post(url, upstreamBody, {
      headers,
      timeout: 60_000,
      validateStatus: () => true,
    });

    if (res.status < 200 || res.status >= 300) {
      const e: any = new Error(`upstream ${res.status}: ${tryStringify(res.data)}`);
      e.response = res;
      throw e;
    }

    const data = buildNonStreamResponse(inputFormat, providerType, res.data, model);
    return { status: res.status, data };
  }

  private async streamProvider(
    p: ProviderConfig,
    inputFormat: Format,
    body: any,
    model: string,
    res: ExpressResponse,
    onUsage?: (usage: { input?: number; output?: number }) => void,
  ): Promise<void> {
    const providerType = (p.type || 'openai') as Format;
    const norm = parseRequest(inputFormat, body);
    norm.model = model;
    norm.stream = true;
    const upstreamBody = buildRequest(providerType, norm);

    const url = joinUrl(p.baseUrl, providerEndpointPath(providerType));
    const headers = providerHeaders(providerType, p.apiKey);

    const upstream = await axios.post(url, upstreamBody, {
      headers,
      timeout: 120_000,
      validateStatus: () => true,
      responseType: 'stream',
    });

    if (upstream.status < 200 || upstream.status >= 300) {
      const raw = await readStream(upstream.data);
      let msg = `upstream ${upstream.status}`;
      try { msg = JSON.parse(raw)?.error?.message || msg; } catch {}
      const e: any = new Error(msg);
      e.response = { status: upstream.status };
      throw e;
    }

    if (!res.headersSent) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();
    }

    const translator = new SSETranslator(providerType, inputFormat, model, onUsage);
    upstream.data.pipe(translator).pipe(res);

    return new Promise<void>((resolve, reject) => {
      upstream.data.on('end', resolve);
      upstream.data.on('error', reject);
      translator.on('error', reject);
    });
  }
}

// ════════════════════════════════════════════════════════════════
// Provider-side helpers
// ════════════════════════════════════════════════════════════════
function joinUrl(base: string, path: string) {
  return base.replace(/\/+$/, '') + (path.startsWith('/') ? path : '/' + path);
}

function providerEndpointPath(t: Format): string {
  if (t === 'anthropic') return '/messages';
  if (t === 'responses') return '/responses';
  return '/chat/completions';
}

function providerHeaders(t: Format, apiKey: string): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (t === 'anthropic') {
    h['x-api-key'] = apiKey;
    h['anthropic-version'] = '2023-06-01';
  } else {
    h['Authorization'] = `Bearer ${apiKey}`;
  }
  return h;
}

function pickModel(p: ProviderConfig, body: any): string {
  if (body?.model && p.models?.includes(body.model)) return body.model;
  return p.models?.[0] || body?.model || '';
}

function tryStringify(v: any) {
  try { return typeof v === 'string' ? v.slice(0, 500) : JSON.stringify(v).slice(0, 500); } catch { return String(v); }
}

function makeLog(
  req: RouteRequest,
  provider: string | undefined,
  model: string | undefined,
  attempts: LogAttempt[],
  ok: boolean,
  status: number,
  ms: number,
  inputTokens?: number,
  outputTokens?: number,
): LogEntry {
  // Calculate total tokens from attempts if not provided
  const totalInput = inputTokens ?? attempts.reduce((sum, a) => sum + (a.inputTokens ?? 0), 0);
  const totalOutput = outputTokens ?? attempts.reduce((sum, a) => sum + (a.outputTokens ?? 0), 0);

  return {
    id: 'l_' + Math.random().toString(36).slice(2, 10),
    ts: Date.now(),
    endpoint: req.endpoint,
    provider,
    model,
    attempts,
    ok,
    status,
    ms,
    inputTokens: totalInput || undefined,
    outputTokens: totalOutput || undefined,
  };
}

async function readStream(stream: any): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    stream.on('data', (c: Buffer) => chunks.push(Buffer.from(c)));
    stream.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')));
    stream.on('error', reject);
  });
}

// ════════════════════════════════════════════════════════════════
// Normalized request representation (the hub of all translations)
// ════════════════════════════════════════════════════════════════
interface NormMessage { role: 'user' | 'assistant' | 'system'; text: string; }
interface NormReq {
  model: string;
  system?: string;
  messages: NormMessage[];
  temperature?: number;
  max_tokens?: number;
  top_p?: number;
  stream: boolean;
  // Responses API extras (passthrough)
  reasoning?: any;
}

function parseRequest(from: Format, body: any): NormReq {
  if (from === 'openai') {
    const msgs: NormMessage[] = (body.messages || []).map((m: any) => ({
      role: m.role === 'assistant' ? 'assistant' : m.role === 'system' ? 'system' : 'user',
      text: contentToText(m.content),
    }));
    const sysParts = msgs.filter((m) => m.role === 'system').map((m) => m.text);
    return {
      model: body.model || '',
      system: sysParts.length ? sysParts.join('\n') : undefined,
      messages: msgs.filter((m) => m.role !== 'system'),
      temperature: body.temperature,
      max_tokens: body.max_tokens,
      top_p: body.top_p,
      stream: !!body.stream,
    };
  }
  if (from === 'anthropic') {
    const msgs: NormMessage[] = (body.messages || []).map((m: any) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      text: contentToText(m.content),
    }));
    return {
      model: body.model || '',
      system: body.system ? String(body.system) : undefined,
      messages: msgs,
      temperature: body.temperature,
      max_tokens: body.max_tokens,
      top_p: body.top_p,
      stream: !!body.stream,
    };
  }
  // 'responses' — input is either a string or an array of {role, content:[{type:'input_text', text}]}
  const inputMsgs: NormMessage[] = [];
  if (typeof body.input === 'string') {
    inputMsgs.push({ role: 'user', text: body.input });
  } else if (Array.isArray(body.input)) {
    for (const item of body.input) {
      const role = item.role === 'assistant' ? 'assistant' : item.role === 'system' ? 'system' : 'user';
      let text = '';
      if (typeof item.content === 'string') text = item.content;
      else if (Array.isArray(item.content)) {
        text = item.content
          .map((c: any) => (typeof c === 'string' ? c : c?.text ?? ''))
          .filter(Boolean)
          .join('\n');
      }
      inputMsgs.push({ role, text });
    }
  }
  const sysParts = inputMsgs.filter((m) => m.role === 'system').map((m) => m.text);
  return {
    model: body.model || '',
    system: body.instructions || (sysParts.length ? sysParts.join('\n') : undefined),
    messages: inputMsgs.filter((m) => m.role !== 'system'),
    temperature: body.temperature,
    max_tokens: body.max_output_tokens,
    top_p: body.top_p,
    stream: !!body.stream,
    reasoning: body.reasoning,
  };
}

function buildRequest(to: Format, n: NormReq): any {
  if (to === 'openai') {
    const messages: any[] = [];
    if (n.system) messages.push({ role: 'system', content: n.system });
    for (const m of n.messages) messages.push({ role: m.role, content: m.text });
    return {
      model: n.model,
      messages,
      stream: n.stream,
      temperature: n.temperature,
      max_tokens: n.max_tokens,
      top_p: n.top_p,
    };
  }
  if (to === 'anthropic') {
    return {
      model: n.model,
      max_tokens: n.max_tokens ?? 1024,
      system: n.system,
      messages: n.messages.map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.text })),
      temperature: n.temperature,
      top_p: n.top_p,
      stream: n.stream,
    };
  }
  // responses — use structured input array form to preserve role information
  const input = n.messages.map((m) => ({
    role: m.role,
    content: [{ type: m.role === 'assistant' ? 'output_text' : 'input_text', text: m.text }],
  }));
  return {
    model: n.model,
    input,
    instructions: n.system,
    stream: n.stream,
    temperature: n.temperature,
    max_output_tokens: n.max_tokens,
    top_p: n.top_p,
    ...(n.reasoning ? { reasoning: n.reasoning } : {}),
  };
}

function contentToText(c: any): string {
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) {
    return c
      .map((p) => (typeof p === 'string' ? p : p?.text ?? ''))
      .filter(Boolean)
      .join('\n');
  }
  return '';
}

// ════════════════════════════════════════════════════════════════
// Non-streaming response translation (provider-shape → client-shape)
// ════════════════════════════════════════════════════════════════
function buildNonStreamResponse(clientFmt: Format, providerType: Format, raw: any, model: string): any {
  const text = extractAssistantText(providerType, raw);
  const usage = extractUsage(providerType, raw);
  const stopReason = extractStopReason(providerType, raw);
  const id = raw?.id || randomId(clientFmt);

  if (clientFmt === 'openai') {
    return {
      id: id.startsWith('chatcmpl') ? id : 'chatcmpl-' + id.slice(0, 24),
      object: 'chat.completion',
      created: Math.floor(Date.now() / 1000),
      model: raw?.model || model,
      choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: stopReason || 'stop' }],
      usage: {
        prompt_tokens: usage.input ?? 0,
        completion_tokens: usage.output ?? 0,
        total_tokens: (usage.input ?? 0) + (usage.output ?? 0),
      },
    };
  }
  if (clientFmt === 'anthropic') {
    return {
      id: id.startsWith('msg_') ? id : 'msg_' + id.slice(0, 24),
      type: 'message',
      role: 'assistant',
      model: raw?.model || model,
      content: [{ type: 'text', text }],
      stop_reason: stopReason || 'end_turn',
      usage: { input_tokens: usage.input ?? 0, output_tokens: usage.output ?? 0 },
    };
  }
  // responses
  return {
    id: id.startsWith('resp_') ? id : 'resp_' + id.slice(0, 24),
    object: 'response',
    created_at: Math.floor(Date.now() / 1000),
    model: raw?.model || model,
    status: 'completed',
    output: [
      {
        id: 'msg_' + Math.random().toString(36).slice(2, 12),
        type: 'message',
        role: 'assistant',
        status: 'completed',
        content: [{ type: 'output_text', text, annotations: [], logprobs: [] }],
      },
    ],
    usage: {
      input_tokens: usage.input ?? 0,
      output_tokens: usage.output ?? 0,
      total_tokens: (usage.input ?? 0) + (usage.output ?? 0),
    },
  };
}

function extractAssistantText(providerType: Format, raw: any): string {
  if (providerType === 'openai') return raw?.choices?.[0]?.message?.content ?? '';
  if (providerType === 'anthropic') {
    return ((raw?.content || []) as any[])
      .filter((c) => c.type === 'text')
      .map((c) => c.text)
      .join('');
  }
  // responses
  const output = raw?.output;
  if (!Array.isArray(output)) return '';
  const parts: string[] = [];
  for (const item of output) {
    if (item?.type === 'message' && Array.isArray(item.content)) {
      for (const c of item.content) {
        if (c?.type === 'output_text' && typeof c.text === 'string') parts.push(c.text);
      }
    }
  }
  return parts.join('');
}

function extractUsage(t: Format, raw: any): { input?: number; output?: number } {
  const u = raw?.usage;
  if (!u) return {};
  if (t === 'openai') return { input: u.prompt_tokens, output: u.completion_tokens };
  if (t === 'anthropic') return { input: u.input_tokens, output: u.output_tokens };
  return { input: u.input_tokens, output: u.output_tokens };
}

function extractStopReason(t: Format, raw: any): string | undefined {
  if (t === 'openai') return raw?.choices?.[0]?.finish_reason;
  if (t === 'anthropic') return raw?.stop_reason;
  return raw?.status === 'completed' ? 'stop' : raw?.status;
}

function randomId(fmt: Format): string {
  const r = Math.random().toString(36).slice(2, 14);
  if (fmt === 'anthropic') return 'msg_' + r;
  if (fmt === 'responses') return 'resp_' + r;
  return 'chatcmpl-' + r;
}

// ════════════════════════════════════════════════════════════════
// Streaming SSE translator
// Buffer-aware: properly accumulates partial chunks into events
// (an SSE event ends with a blank line `\n\n`)
// ════════════════════════════════════════════════════════════════
class SSETranslator extends Transform {
  private buf = '';
  private id: string;
  private created = Math.floor(Date.now() / 1000);
  private startedClient = false;
  private finishedClient = false;
  private contentIndex = 0;
  private outputItemIndex = 0;
  private usage: { input?: number; output?: number } | undefined;
  private onUsage?: (usage: { input?: number; output?: number }) => void;

  constructor(
    private readonly providerType: Format,
    private readonly clientFmt: Format,
    private readonly model: string,
    onUsage?: (usage: { input?: number; output?: number }) => void,
  ) {
    super();
    this.id = randomId(clientFmt);
    this.onUsage = onUsage;
  }

  _transform(chunk: Buffer, _enc: BufferEncoding, cb: (err?: any) => void) {
    this.buf += chunk.toString('utf-8');
    let idx: number;
    // Event boundary in SSE is a blank line (\n\n). Some servers use \r\n\r\n.
    while ((idx = nextEventBoundary(this.buf)) !== -1) {
      const block = this.buf.slice(0, idx);
      this.buf = this.buf.slice(idx).replace(/^(\r?\n)+/, '');
      this.processEvent(block);
    }
    cb();
  }

  _flush(cb: (err?: any) => void) {
    if (this.buf.trim()) {
      this.processEvent(this.buf);
      this.buf = '';
    }
    if (!this.finishedClient) this.emitClientFinish();
    cb();
  }

  /** Parse one SSE event block (may have multiple `event:` / `data:` lines). */
  private processEvent(block: string) {
    let event = '';
    const dataLines: string[] = [];
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith('event:')) {
        event = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    const dataStr = dataLines.join('\n').trim();
    if (!dataStr) return;
    if (dataStr === '[DONE]') {
      // OpenAI sentinel
      this.emitClientFinish();
      return;
    }

    let parsed: any;
    try { parsed = JSON.parse(dataStr); } catch { return; }

    // Decode provider event into normalized deltas
    const norms = this.decodeProviderEvent(event, parsed);
    for (const n of norms) this.emitClient(n);
  }

  /** Provider-shape SSE event → normalized deltas. */
  private decodeProviderEvent(
    event: string,
    data: any,
  ): { kind: 'start' | 'text' | 'finish' | 'usage'; text?: string; finishReason?: string; usage?: any; id?: string; model?: string }[] {
    if (this.providerType === 'openai') {
      // OpenAI chat.completion.chunk: { choices: [{ delta: { content }, finish_reason }] }
      const choice = data?.choices?.[0];
      if (!choice) return [];
      const out: any[] = [];
      if (data?.id && !this.startedClient) out.push({ kind: 'start', id: data.id, model: data.model });
      if (choice.delta?.content) out.push({ kind: 'text', text: choice.delta.content });
      if (choice.finish_reason) out.push({ kind: 'finish', finishReason: choice.finish_reason, usage: data.usage });
      return out;
    }
    if (this.providerType === 'anthropic') {
      // event-driven: message_start / content_block_delta / message_delta / message_stop
      switch (event) {
        case 'message_start':
          return [{ kind: 'start', id: data?.message?.id, model: data?.message?.model }];
        case 'content_block_delta':
          if (data?.delta?.type === 'text_delta') return [{ kind: 'text', text: data.delta.text }];
          return [];
        case 'message_delta':
          if (data?.delta?.stop_reason) return [{ kind: 'finish', finishReason: data.delta.stop_reason, usage: data.usage }];
          return [];
        case 'message_stop':
          return [{ kind: 'finish', finishReason: 'stop' }];
        default:
          return [];
      }
    }
    // 'responses' provider — event types: response.created, response.output_text.delta, response.completed, ...
    switch (event) {
      case 'response.created':
        return [{ kind: 'start', id: data?.response?.id, model: data?.response?.model }];
      case 'response.output_text.delta': {
        const text = typeof data?.delta === 'string' ? data.delta : data?.delta?.text;
        return text ? [{ kind: 'text', text }] : [];
      }
      case 'response.completed':
        return [{ kind: 'finish', finishReason: 'stop', usage: data?.response?.usage }];
      default:
        return [];
    }
  }

  /** Emit a normalized delta to the wire in the client's format. */
  private emitClient(n: { kind: string; text?: string; finishReason?: string; usage?: any; id?: string; model?: string }) {
    if (n.id) this.id = this.normalizeId(n.id);
    if (n.kind === 'start') {
      this.startedClient = true;
      this.emitStart(n.model);
      return;
    }
    if (n.kind === 'text' && n.text) {
      if (!this.startedClient) { this.startedClient = true; this.emitStart(); }
      this.emitText(n.text);
      return;
    }
    if (n.kind === 'finish') {
      this.emitClientFinish(n.finishReason, n.usage);
      return;
    }
  }

  private normalizeId(id: string): string {
    if (this.clientFmt === 'anthropic') return id.startsWith('msg_') ? id : 'msg_' + id.slice(0, 24);
    if (this.clientFmt === 'responses') return id.startsWith('resp_') ? id : 'resp_' + id.slice(0, 24);
    return id.startsWith('chatcmpl') ? id : 'chatcmpl-' + id.slice(0, 24);
  }

  private emitStart(model?: string) {
    const m = model || this.model;
    if (this.clientFmt === 'openai') {
      const evt = {
        id: this.id, object: 'chat.completion.chunk', created: this.created, model: m,
        choices: [{ index: 0, delta: { role: 'assistant', content: '' }, finish_reason: null }],
      };
      this.push(`data: ${JSON.stringify(evt)}\n\n`);
      return;
    }
    if (this.clientFmt === 'anthropic') {
      const start = {
        type: 'message_start',
        message: { id: this.id, type: 'message', role: 'assistant', model: m, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } },
      };
      this.push(`event: message_start\ndata: ${JSON.stringify(start)}\n\n`);
      const cbStart = { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } };
      this.push(`event: content_block_start\ndata: ${JSON.stringify(cbStart)}\n\n`);
      return;
    }
    // responses
    const created = {
      type: 'response.created',
      response: { id: this.id, object: 'response', created_at: this.created, model: m, status: 'in_progress', output: [] },
    };
    this.push(`event: response.created\ndata: ${JSON.stringify(created)}\n\n`);
    const itemAdded = {
      type: 'response.output_item.added', output_index: this.outputItemIndex,
      item: { id: 'msg_' + Math.random().toString(36).slice(2, 12), type: 'message', status: 'in_progress', role: 'assistant', content: [] },
    };
    this.push(`event: response.output_item.added\ndata: ${JSON.stringify(itemAdded)}\n\n`);
    const partAdded = {
      type: 'response.content_part.added', output_index: this.outputItemIndex, content_index: this.contentIndex,
      part: { type: 'output_text', text: '', annotations: [] },
    };
    this.push(`event: response.content_part.added\ndata: ${JSON.stringify(partAdded)}\n\n`);
  }

  private emitText(text: string) {
    if (this.clientFmt === 'openai') {
      const evt = {
        id: this.id, object: 'chat.completion.chunk', created: this.created, model: this.model,
        choices: [{ index: 0, delta: { content: text }, finish_reason: null }],
      };
      this.push(`data: ${JSON.stringify(evt)}\n\n`);
      return;
    }
    if (this.clientFmt === 'anthropic') {
      const evt = { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } };
      this.push(`event: content_block_delta\ndata: ${JSON.stringify(evt)}\n\n`);
      return;
    }
    // responses
    const evt = {
      type: 'response.output_text.delta',
      output_index: this.outputItemIndex, content_index: this.contentIndex,
      delta: text,
    };
    this.push(`event: response.output_text.delta\ndata: ${JSON.stringify(evt)}\n\n`);
  }

  private emitClientFinish(reason?: string, usage?: any) {
    if (this.finishedClient) return;
    this.finishedClient = true;
    const fr = reason || 'stop';

    // Capture usage for log
    if (usage) {
      this.usage = {
        input: usage.prompt_tokens ?? usage.input_tokens ?? 0,
        output: usage.completion_tokens ?? usage.output_tokens ?? 0,
      };
      if (this.onUsage && this.usage) {
        this.onUsage(this.usage);
      }
    }

    if (this.clientFmt === 'openai') {
      const evt: any = {
        id: this.id, object: 'chat.completion.chunk', created: this.created, model: this.model,
        choices: [{ index: 0, delta: {}, finish_reason: fr }],
      };
      if (usage) {
        evt.usage = {
          prompt_tokens: usage.prompt_tokens ?? usage.input_tokens ?? 0,
          completion_tokens: usage.completion_tokens ?? usage.output_tokens ?? 0,
          total_tokens: usage.total_tokens ?? ((usage.prompt_tokens ?? usage.input_tokens ?? 0) + (usage.completion_tokens ?? usage.output_tokens ?? 0)),
        };
      }
      this.push(`data: ${JSON.stringify(evt)}\n\n`);
      this.push(`data: [DONE]\n\n`);
      return;
    }
    if (this.clientFmt === 'anthropic') {
      this.push(`event: content_block_stop\ndata: ${JSON.stringify({ type: 'content_block_stop', index: 0 })}\n\n`);
      const md: any = { type: 'message_delta', delta: { stop_reason: fr, stop_sequence: null } };
      if (usage) md.usage = { input_tokens: usage.input_tokens ?? usage.prompt_tokens ?? 0, output_tokens: usage.output_tokens ?? usage.completion_tokens ?? 0 };
      this.push(`event: message_delta\ndata: ${JSON.stringify(md)}\n\n`);
      this.push(`event: message_stop\ndata: ${JSON.stringify({ type: 'message_stop' })}\n\n`);
      return;
    }
    // responses
    const partDone = {
      type: 'response.content_part.done',
      output_index: this.outputItemIndex, content_index: this.contentIndex,
      part: { type: 'output_text', text: '', annotations: [] },
    };
    this.push(`event: response.content_part.done\ndata: ${JSON.stringify(partDone)}\n\n`);
    const itemDone = {
      type: 'response.output_item.done', output_index: this.outputItemIndex,
      item: { id: 'msg_' + Math.random().toString(36).slice(2, 12), type: 'message', status: 'completed', role: 'assistant', content: [{ type: 'output_text', text: '', annotations: [] }] },
    };
    this.push(`event: response.output_item.done\ndata: ${JSON.stringify(itemDone)}\n\n`);
    const completed: any = {
      type: 'response.completed',
      response: { id: this.id, object: 'response', created_at: this.created, model: this.model, status: 'completed', output: [] },
    };
    if (usage) completed.response.usage = {
      input_tokens: usage.input_tokens ?? usage.prompt_tokens ?? 0,
      output_tokens: usage.output_tokens ?? usage.completion_tokens ?? 0,
      total_tokens: usage.total_tokens ?? ((usage.input_tokens ?? usage.prompt_tokens ?? 0) + (usage.output_tokens ?? usage.completion_tokens ?? 0)),
    };
    this.push(`event: response.completed\ndata: ${JSON.stringify(completed)}\n\n`);
  }
}

/** Returns the index just past the next blank-line event boundary, or -1. */
function nextEventBoundary(s: string): number {
  const a = s.indexOf('\n\n');
  const b = s.indexOf('\r\n\r\n');
  if (a === -1 && b === -1) return -1;
  if (a === -1) return b + 4;
  if (b === -1) return a + 2;
  return Math.min(a + 2, b + 4);
}
