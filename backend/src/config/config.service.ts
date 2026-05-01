import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { Injectable, OnModuleInit } from '@nestjs/common';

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

export interface AppConfig {
  localApiKey: string;
  port: number;
  providers: ProviderConfig[];
}

const DEFAULT: AppConfig = {
  localApiKey: 'local-key-123',
  port: 3000,
  providers: [],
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
}

function cryptoRandomId(): string {
  return 'p_' + Math.random().toString(36).slice(2, 10);
}
