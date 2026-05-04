// Thin fetch helper. Admin endpoints are not behind the local key.
async function j<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
  });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return res.json();
}

// Check if running inside Tauri
function isTauri(): boolean {
  return !!(window as any).__TAURI__;
}

// Get base URL: publicUrl from system config, or fallback to localhost
export function getBaseUrl(): string {
  const publicUrl = localStorage.getItem('publicUrl');
  if (publicUrl) return publicUrl;
  return `http://localhost:3000`;
}

// Get API base URL for direct calls (not admin endpoints)
export function getApiBaseUrl(): string {
  const base = getBaseUrl();
  // Remove trailing slash if present
  return base.endsWith('/') ? base.slice(0, -1) : base;
}

// Build absolute URL
function buildUrl(path: string): string {
  const base = getApiBaseUrl();
  return base.endsWith('/') ? base + path.slice(1) : base + path;
}

export type Protocol = 'openai' | 'anthropic' | 'responses';

export interface Provider {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  models: string[];
  priority: number;
  enabled?: boolean;
  type?: Protocol;
}

// ──────────────── Model Group Types ────────────────

export interface ModelGroup {
  id: string;
  name: string;
  virtualModel: string;
  description?: string;
}

export interface GroupProvider {
  id: string;
  groupId: string;
  providerId: string;
  type: 'primary' | 'backup';
  weight: number;
  enabled?: boolean;
  provider?: Provider;
}

export interface ModelGroupDetail extends ModelGroup {
  providers: GroupProvider[];
}

// ──────────────── Proxy Status ────────────────

export interface ProxyStatus {
  enabled: boolean;
}

export interface SystemConfig {
  logStoragePath: string;
  configStoragePath: string;
  publicUrl: string;
  language: string;
  theme: string;
}

export const PROTO_PATH: Record<Protocol, string> = {
  openai: '/v1/chat/completions',
  anthropic: '/v1/messages',
  responses: '/v1/responses',
};

export const PROTO_LABEL: Record<Protocol, string> = {
  openai: 'OpenAI Chat Completions',
  anthropic: 'Anthropic Messages',
  responses: 'OpenAI Responses (new)',
};

/** Build a sample request body for the given protocol + prompt. */
export function buildBody(proto: Protocol, prompt: string, stream: boolean) {
  if (proto === 'openai') {
    return { messages: [{ role: 'user', content: prompt }], stream };
  }
  if (proto === 'anthropic') {
    return { messages: [{ role: 'user', content: prompt }], max_tokens: 1024, stream };
  }
  return { input: prompt, stream };
}

// ──────────────── Stability & Health Types ────────────────

export interface HealthOverview {
  timestamp: number;
  enabled: boolean;
  providers: ProviderHealthStatus[];
  summary: HealthSummary;
}

export interface ProviderHealthStatus {
  id: string;
  name: string;
  enabled: boolean;
  status: 'healthy' | 'degraded' | 'circuit_open' | 'disabled';
  metrics: HealthMetrics;
  circuitBreaker: CircuitBreakerInfo;
}

export interface HealthMetrics {
  successRate: number;
  avgLatency: number;
  p95Latency: number;
  totalChecks: number;
  consecutiveFailures: number;
  lastSuccessAt?: number;
  lastFailureAt?: number;
}

export interface CircuitBreakerInfo {
  state: 'closed' | 'half_open' | 'open';
  failureCount: number;
  openedAt?: number;
  nextRecoveryAt?: number;
}

export interface HealthSummary {
  total: number;
  healthy: number;
  degraded: number;
  circuitOpen: number;
  disabled: number;
}

export interface LatencyStats {
  enabled: boolean;
  thresholds: {
    warnThreshold: number;
    maxThreshold: number;
  };
  providers: ProviderLatencyInfo[];
}

export interface ProviderLatencyInfo {
  providerId: string;
  avgLatency: number;
  p95Latency: number;
  isWarning: boolean;
  isExcessive: boolean;
  adjustedWeightFactor: number;
}

export interface StabilityConfig {
  enabled: boolean;
  healthCheck: {
    enabled: boolean;
    interval: number;
    timeout: number;
    failureThreshold: number;
    probePath: string;
  };
  circuitBreaker: {
    windowSize: number;
    failureRateThreshold: number;
    minRequestThreshold: number;
    breakDuration: number;
    halfOpenSuccessThreshold: number;
  };
  latencyAware: {
    enabled: boolean;
    thresholds: {
      warnThreshold: number;
      maxThreshold: number;
      windowSize: number;
    };
    weightAdjustmentFactor: number;
  };
  retry: {
    maxRetries: number;
    baseDelay: number;
    maxDelay: number;
    backoffFactor: number;
    retryableStatusCodes: number[];
  };
}

export const api = {
  listProviders: () => j<Provider[]>(buildUrl('/admin/providers')),
  createProvider: (p: Partial<Provider>) =>
    j<Provider>(buildUrl('/admin/providers'), { method: 'POST', body: JSON.stringify(p) }),
  updateProvider: (id: string, p: Partial<Provider>) =>
    j<Provider>(buildUrl(`/admin/providers/${id}`), { method: 'PUT', body: JSON.stringify(p) }),
  deleteProvider: (id: string) =>
    j(buildUrl(`/admin/providers/${id}`), { method: 'DELETE' }),

  getConfig: () => j<{ localApiKey: string; port: number }>(buildUrl('/admin/providers/config')),
  setConfig: (c: { localApiKey?: string }) =>
    j(buildUrl('/admin/providers/config'), { method: 'PUT', body: JSON.stringify(c) }),

  logs: () => j<any[]>(buildUrl('/admin/logs')),
  clearLogs: () => j(buildUrl('/admin/logs'), { method: 'DELETE' }),

  /** Non-streaming call: returns the raw HTTP response text + status. */
  call: async (proto: Protocol, prompt: string, key: string) => {
    const body = buildBody(proto, prompt, false);
    const baseUrl = getApiBaseUrl();
    const r = await fetch(`${baseUrl}${PROTO_PATH[proto]}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify(body),
    });
    return { status: r.status, body: await r.text() };
  },

  // ──────────────── Model Groups ────────────────

  listModelGroups: () => j<ModelGroup[]>(buildUrl('/admin/model-groups')),

  getModelGroup: (id: string) => j<ModelGroupDetail>(buildUrl(`/admin/model-groups/${id}`)),

  createModelGroup: (g: Partial<ModelGroup>) =>
    j<ModelGroup>(buildUrl('/admin/model-groups'), { method: 'POST', body: JSON.stringify(g) }),

  updateModelGroup: (id: string, g: Partial<ModelGroup>) =>
    j<ModelGroup>(buildUrl(`/admin/model-groups/${id}`), { method: 'PUT', body: JSON.stringify(g) }),

  deleteModelGroup: (id: string) =>
    j(buildUrl(`/admin/model-groups/${id}`), { method: 'DELETE' }),

  listGroupProviders: (id: string) => j<GroupProvider[]>(buildUrl(`/admin/model-groups/${id}/providers`)),

  addGroupProvider: (gp: Partial<GroupProvider>) =>
    j<GroupProvider>(buildUrl('/admin/model-groups/providers'), { method: 'POST', body: JSON.stringify(gp) }),

  updateGroupProvider: (id: string, gp: Partial<GroupProvider>) =>
    j<GroupProvider>(buildUrl(`/admin/model-groups/providers/${id}`), { method: 'PUT', body: JSON.stringify(gp) }),

  deleteGroupProvider: (id: string) =>
    j(buildUrl(`/admin/model-groups/providers/${id}`), { method: 'DELETE' }),

  getRoutePreview: (model: string) => j<any>(buildUrl(`/admin/model-groups/route/preview?model=${encodeURIComponent(model)}`)),

  // ──────────────── Proxy Status ────────────────

  getProxyStatus: () => j<ProxyStatus>(buildUrl('/admin/proxy-status')),

  setProxyStatus: (enabled: boolean) =>
    j<ProxyStatus>(buildUrl('/admin/proxy-status'), { method: 'PUT', body: JSON.stringify({ enabled }) }),

  // ──────────────── System Config ────────────────

  getSystemConfig: () => j<SystemConfig>(buildUrl('/admin/system-config')),

  saveSystemConfig: (config: Partial<SystemConfig>) =>
    j(buildUrl('/admin/system-config'), { method: 'PUT', body: JSON.stringify(config) }),

  // ──────────────── Stability & Health ────────────────

  getHealthOverview: () => j<HealthOverview>(buildUrl('/admin/health')),

  checkHealthNow: () =>
    j<{ success: boolean; results: any[] }>(buildUrl('/admin/health/check-now'), { method: 'POST' }),

  getProviderHealth: (providerId: string) =>
    j<any>(buildUrl(`/admin/health/${providerId}`)),

  disableProvider: (providerId: string, reason?: string) =>
    j(buildUrl(`/admin/health/${providerId}/disable`), {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  enableProvider: (providerId: string) =>
    j(buildUrl(`/admin/health/${providerId}/enable`), { method: 'POST' }),

  resetCircuitBreaker: (providerId: string) =>
    j(buildUrl(`/admin/health/${providerId}/reset-circuit`), { method: 'POST' }),

  getStabilityConfig: () => j<StabilityConfig>(buildUrl('/admin/stability/config')),

  updateStabilityConfig: (config: Partial<StabilityConfig>) =>
    j<StabilityConfig>(buildUrl('/admin/stability/config'), {
      method: 'PUT',
      body: JSON.stringify(config),
    }),

  getLatencyStats: () => j<LatencyStats>(buildUrl('/admin/stability/latency')),

  /**
   * Streaming call: invokes onChunk for each SSE event payload.
   * `onChunk` receives the parsed text segment (best-effort), not the raw SSE line.
   * `onRaw` receives the raw SSE block for the inspector.
   * Returns a function that aborts the stream.
   */
  callStream: (
    proto: Protocol,
    prompt: string,
    key: string,
    onChunk: (text: string) => void,
    onRaw: (block: string) => void,
    onDone: (err?: string) => void,
  ) => {
    const body = buildBody(proto, prompt, true);
    const ctrl = new AbortController();
    const baseUrl = getApiBaseUrl();

    fetch(`${baseUrl}${PROTO_PATH[proto]}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    })
      .then(async (r) => {
        if (!r.ok) {
          onDone(`HTTP ${r.status}: ${await r.text()}`);
          return;
        }
        const reader = r.body!.getReader();
        const decoder = new TextDecoder();
        let buf = '';

        const pump = async (): Promise<void> => {
          const { done, value } = await reader.read();
          if (done) {
            if (buf.trim()) onRaw(buf);
            onDone();
            return;
          }
          buf += decoder.decode(value, { stream: true });
          // SSE event boundary: blank line
          let idx;
          while ((idx = nextBoundary(buf)) !== -1) {
            const block = buf.slice(0, idx).trim();
            buf = buf.slice(idx).replace(/^(\r?\n)+/, '');
            if (!block) continue;
            onRaw(block);
            const text = extractText(proto, block);
            if (text) onChunk(text);
          }
          return pump();
        };
        await pump();
      })
      .catch((e) => onDone(String(e)));

    return () => ctrl.abort();
  },

  /**
   * 带模型参数的非流式调用
   */
  callWithModel: async (
    proto: Protocol,
    prompt: string,
    model: string,
    key: string,
  ) => {
    const body: any = buildBody(proto, prompt, false);
    body.model = model;
    const baseUrl = getApiBaseUrl();
    const r = await fetch(`${baseUrl}${PROTO_PATH[proto]}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify(body),
    });
    return { status: r.status, body: await r.text() };
  },

  /**
   * 带模型参数的流式调用
   */
  callStreamWithModel: (
    proto: Protocol,
    prompt: string,
    model: string,
    key: string,
    onChunk: (text: string) => void,
    onRaw: (block: string) => void,
    onDone: (err?: string) => void,
  ) => {
    const body: any = buildBody(proto, prompt, true);
    body.model = model;
    const ctrl = new AbortController();
    const baseUrl = getApiBaseUrl();

    fetch(`${baseUrl}${PROTO_PATH[proto]}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    })
      .then(async (r) => {
        if (!r.ok) {
          onDone(`HTTP ${r.status}: ${await r.text()}`);
          return;
        }
        const reader = r.body!.getReader();
        const decoder = new TextDecoder();
        let buf = '';

        const pump = async (): Promise<void> => {
          const { done, value } = await reader.read();
          if (done) {
            if (buf.trim()) onRaw(buf);
            onDone();
            return;
          }
          buf += decoder.decode(value, { stream: true });
          // SSE event boundary: blank line
          let idx;
          while ((idx = nextBoundary(buf)) !== -1) {
            const block = buf.slice(0, idx).trim();
            buf = buf.slice(idx).replace(/^(\r?\n)+/, '');
            if (!block) continue;
            onRaw(block);
            const text = extractText(proto, block);
            if (text) onChunk(text);
          }
          return pump();
        };
        await pump();
      })
      .catch((e) => onDone(String(e)));

    return () => ctrl.abort();
  },
};

function nextBoundary(s: string): number {
  const a = s.indexOf('\n\n');
  const b = s.indexOf('\r\n\r\n');
  if (a === -1 && b === -1) return -1;
  if (a === -1) return b + 4;
  if (b === -1) return a + 2;
  return Math.min(a + 2, b + 4);
}

/** Best-effort text extractor for each SSE flavour. */
function extractText(proto: Protocol, block: string): string {
  let event = '';
  const dataLines: string[] = [];
  for (const line of block.split(/\r?\n/)) {
    if (line.startsWith('event:')) event = line.slice(6).trim();
    else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart());
  }
  const dataStr = dataLines.join('\n').trim();
  if (!dataStr || dataStr === '[DONE]') return '';
  let p: any;
  try { p = JSON.parse(dataStr); } catch { return ''; }

  if (proto === 'openai') {
    return p?.choices?.[0]?.delta?.content || '';
  }
  if (proto === 'anthropic') {
    if (event === 'content_block_delta' && p?.delta?.type === 'text_delta') return p.delta.text || '';
    return '';
  }
  // responses
  if (event === 'response.output_text.delta') {
    return typeof p?.delta === 'string' ? p.delta : (p?.delta?.text || '');
  }
  return '';
}
