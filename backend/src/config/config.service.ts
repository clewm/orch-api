import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { Injectable, OnModuleInit } from '@nestjs/common';

// Import stability configs
import {
  CircuitBreakerConfig,
  DEFAULT_CIRCUIT_BREAKER_CONFIG,
  LatencyAwareConfig,
  DEFAULT_LATENCY_AWARE_CONFIG,
  RetryConfig,
  DEFAULT_RETRY_CONFIG,
  CircuitBreakerState,
  ProviderHealthStatus,
} from '../health/interfaces';

export interface ProviderConfig {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  models: string[];
  priority: number;
  enabled?: boolean;
  /** Upstream protocol: "openai" (chat/completions), "anthropic" (messages), or "responses" (OpenAI Responses API). Defaults to "openai". */
  type?: 'openai' | 'anthropic' | 'responses';
}

/** 模型组配置 */
export interface ModelGroupConfig {
  id: string;
  name: string;
  /** 绑定的虚拟模型名称（用于路由匹配） */
  virtualModel: string;
  /** 描述 */
  description?: string;
}

/** Provider 在模型组中的配置 */
export interface GroupProviderConfig {
  id: string;
  groupId: string;
  providerId: string;
  /** primary | backup */
  type: 'primary' | 'backup';
  /** 权重 (0-100) */
  weight: number;
  enabled?: boolean;
}

export interface AppConfig {
  localApiKey: string;
  port: number;
  providers: ProviderConfig[];
  modelGroups: ModelGroupConfig[];
  groupProviders: GroupProviderConfig[];
  /** 全局代理开关，默认关闭 */
  proxyEnabled: boolean;
  /** 系统配置 */
  systemConfig: SystemConfig;
  /** 稳定性配置 */
  stabilityConfig: StabilityConfig;
  /** Provider 健康状态（持久化） */
  providerHealthStates: Record<string, ProviderHealthStatePersist>;
}

/** 系统配置 */
export interface SystemConfig {
  logStoragePath: string;
  configStoragePath: string;
  publicUrl: string;
  language: string;
  theme: string;
}

/** 健康检查配置 */
export interface HealthCheckConfig {
  enabled: boolean;
  interval: number;       // 探测间隔（毫秒）
  timeout: number;         // 探测超时（毫秒）
  failureThreshold: number; // 连续失败阈值
  probePath: string;        // 探测路径
}

/** 稳定性配置 */
export interface StabilityConfig {
  enabled: boolean;
  healthCheck: HealthCheckConfig;
  circuitBreaker: CircuitBreakerConfig;
  latencyAware: LatencyAwareConfig;
  retry: RetryConfig;
}

/** Provider 健康状态（持久化） */
export interface ProviderHealthStatePersist {
  providerId: string;
  status: ProviderHealthStatus;
  circuitState: CircuitBreakerState;
  consecutiveFailures: number;
  lastSuccessAt?: number;
  lastFailureAt?: number;
  circuitOpenedAt?: number;
  disabledReason?: string;
}

const DEFAULT_SYSTEM_CONFIG: SystemConfig = {
  logStoragePath: '',
  configStoragePath: '',
  publicUrl: '',
  language: 'zh',
  theme: 'dark',
};

const DEFAULT_STABILITY_CONFIG: StabilityConfig = {
  enabled: true,
  healthCheck: {
    enabled: true,
    interval: 30000,
    timeout: 5000,
    failureThreshold: 3,
    probePath: '/models',
  },
  circuitBreaker: DEFAULT_CIRCUIT_BREAKER_CONFIG,
  latencyAware: DEFAULT_LATENCY_AWARE_CONFIG,
  retry: DEFAULT_RETRY_CONFIG,
};

const DEFAULT: AppConfig = {
  localApiKey: 'local-key-123',
  port: 3000,
  providers: [],
  modelGroups: [],
  groupProviders: [],
  proxyEnabled: false,
  systemConfig: DEFAULT_SYSTEM_CONFIG,
  stabilityConfig: DEFAULT_STABILITY_CONFIG,
  providerHealthStates: {},
};

@Injectable()
export class ConfigService implements OnModuleInit {
  private cfg: AppConfig = DEFAULT;
  private readonly file: string;

  constructor() {
    const dir =
      process.env.AI_GATEWAY_CONFIG_DIR ||
      path.join(os.homedir(), '.ai-gateway');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    this.file = path.join(dir, 'config.json');
  }

  onModuleInit() {
    this.load();
  }

  private load() {
    try {
      if (fs.existsSync(this.file)) {
        const raw = fs.readFileSync(this.file, 'utf-8');
        this.cfg = { ...DEFAULT, ...JSON.parse(raw) };
      } else {
        this.save();
      }
    } catch (e) {
      this.cfg = DEFAULT;
    }
  }

  private save() {
    fs.writeFileSync(this.file, JSON.stringify(this.cfg, null, 2), 'utf-8');
  }

  get(): AppConfig {
    return this.cfg;
  }

  getProviders(): ProviderConfig[] {
    return [...(this.cfg.providers || [])].sort(
      (a, b) => a.priority - b.priority,
    );
  }

  getLocalApiKey(): string {
    return this.cfg.localApiKey;
  }

  setLocalApiKey(key: string) {
    this.cfg.localApiKey = key;
    this.save();
  }

  upsertProvider(p: Partial<ProviderConfig> & { id?: string }): ProviderConfig {
    const list = this.cfg.providers || [];
    if (p.id) {
      const idx = list.findIndex((x) => x.id === p.id);
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...p } as ProviderConfig;
        this.cfg.providers = list;
        this.save();
        return list[idx];
      }
    }
    const created: ProviderConfig = {
      id: p.id || cryptoRandomId(),
      name: p.name || 'unnamed',
      baseUrl: p.baseUrl || '',
      apiKey: p.apiKey || '',
      models: p.models || [],
      priority: p.priority ?? 100,
      enabled: p.enabled ?? true,
      type: p.type || 'openai',
    };
    list.push(created);
    this.cfg.providers = list;
    this.save();
    return created;
  }

  removeProvider(id: string) {
    this.cfg.providers = (this.cfg.providers || []).filter((p) => p.id !== id);
    this.save();
  }

  // ════════════════════════════════════════════════════════════════
  // Model Group 管理
  // ════════════════════════════════════════════════════════════════

  getModelGroups(): ModelGroupConfig[] {
    return [...(this.cfg.modelGroups || [])];
  }

  getModelGroup(id: string): ModelGroupConfig | undefined {
    return this.cfg.modelGroups?.find(g => g.id === id);
  }

  getModelGroupByVirtualModel(virtualModel: string): ModelGroupConfig | undefined {
    return this.cfg.modelGroups?.find(g => g.virtualModel === virtualModel);
  }

  upsertModelGroup(p: Partial<ModelGroupConfig> & { id?: string }): ModelGroupConfig {
    const list = this.cfg.modelGroups || [];
    if (p.id) {
      const idx = list.findIndex((x) => x.id === p.id);
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...p } as ModelGroupConfig;
        this.cfg.modelGroups = list;
        this.save();
        return list[idx];
      }
    }
    const created: ModelGroupConfig = {
      id: p.id || 'grp_' + Math.random().toString(36).slice(2, 10),
      name: p.name || 'unnamed',
      virtualModel: p.virtualModel || p.name?.toLowerCase().replace(/\s+/g, '-') || '',
      description: p.description,
    };
    list.push(created);
    this.cfg.modelGroups = list;
    this.save();
    return created;
  }

  removeModelGroup(id: string) {
    this.cfg.modelGroups = (this.cfg.modelGroups || []).filter((g) => g.id !== id);
    // 同时删除该组关联的 providers
    this.cfg.groupProviders = (this.cfg.groupProviders || []).filter((gp) => gp.groupId !== id);
    this.save();
  }

  // ════════════════════════════════════════════════════════════════
  // Group Provider 管理
  // ════════════════════════════════════════════════════════════════

  getGroupProviders(groupId: string): GroupProviderConfig[] {
    return (this.cfg.groupProviders || []).filter(gp => gp.groupId === groupId);
  }

  getAllGroupProviders(): GroupProviderConfig[] {
    return [...(this.cfg.groupProviders || [])];
  }

  upsertGroupProvider(p: Partial<GroupProviderConfig> & { id?: string }): GroupProviderConfig {
    const list = this.cfg.groupProviders || [];
    if (p.id) {
      const idx = list.findIndex((x) => x.id === p.id);
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...p } as GroupProviderConfig;
        this.cfg.groupProviders = list;
        this.save();
        return list[idx];
      }
    }
    const created: GroupProviderConfig = {
      id: p.id || 'gp_' + Math.random().toString(36).slice(2, 10),
      groupId: p.groupId || '',
      providerId: p.providerId || '',
      type: p.type || 'primary',
      weight: p.weight ?? 50,
      enabled: p.enabled ?? true,
    };
    list.push(created);
    this.cfg.groupProviders = list;
    this.save();
    return created;
  }

  removeGroupProvider(id: string) {
    this.cfg.groupProviders = (this.cfg.groupProviders || []).filter((gp) => gp.id !== id);
    this.save();
  }

  /** 获取模型组对应的完整 Provider 配置列表 */
  getGroupProvidersWithConfigs(groupId: string): (GroupProviderConfig & { provider?: ProviderConfig })[] {
    const gps = this.getGroupProviders(groupId);
    return gps.map(gp => ({
      ...gp,
      provider: this.cfg.providers?.find(p => p.id === gp.providerId),
    }));
  }

  // ════════════════════════════════════════════════════════════════
  // 代理控制
  // ════════════════════════════════════════════════════════════════

  isProxyEnabled(): boolean {
    return this.cfg.proxyEnabled ?? false;
  }

  setProxyEnabled(enabled: boolean): void {
    this.cfg.proxyEnabled = enabled;
    this.save();
  }

  // ════════════════════════════════════════════════════════════════
  // 系统配置管理
  // ════════════════════════════════════════════════════════════════

  getSystemConfig(): SystemConfig {
    return { ...this.cfg.systemConfig };
  }

  saveSystemConfig(partial: Partial<SystemConfig>): SystemConfig {
    this.cfg.systemConfig = { ...this.cfg.systemConfig, ...partial };
    this.save();
    return this.getSystemConfig();
  }

  // ════════════════════════════════════════════════════════════════
  // 稳定性配置管理
  // ════════════════════════════════════════════════════════════════

  getStabilityConfig(): StabilityConfig {
    return { ...this.cfg.stabilityConfig };
  }

  saveStabilityConfig(partial: Partial<StabilityConfig>): StabilityConfig {
    this.cfg.stabilityConfig = { ...this.cfg.stabilityConfig, ...partial };
    this.save();
    return this.getStabilityConfig();
  }

  isStabilityEnabled(): boolean {
    return this.cfg.stabilityConfig?.enabled ?? true;
  }

  // ════════════════════════════════════════════════════════════════
  // Provider 健康状态管理（持久化）
  // ════════════════════════════════════════════════════════════════

  getProviderHealthState(providerId: string): ProviderHealthStatePersist | undefined {
    return this.cfg.providerHealthStates?.[providerId];
  }

  getAllProviderHealthStates(): Record<string, ProviderHealthStatePersist> {
    return { ...this.cfg.providerHealthStates };
  }

  saveProviderHealthState(providerId: string, state: ProviderHealthStatePersist): void {
    if (!this.cfg.providerHealthStates) {
      this.cfg.providerHealthStates = {};
    }
    this.cfg.providerHealthStates[providerId] = state;
    this.save();
  }

  removeProviderHealthState(providerId: string): void {
    if (this.cfg.providerHealthStates) {
      delete this.cfg.providerHealthStates[providerId];
      this.save();
    }
  }
}

function cryptoRandomId(): string {
  return 'p_' + Math.random().toString(36).slice(2, 10);
}
