import { Injectable } from '@nestjs/common';

export interface LogAttempt {
  provider: string;
  ok: boolean;
  status?: number;
  error?: string;
  ms: number;
  inputTokens?: number;
  outputTokens?: number;
}

export interface LogEntry {
  id: string;
  ts: number;
  endpoint: string;
  provider?: string;
  model?: string;
  attempts: LogAttempt[];
  ok: boolean;
  status: number;
  ms: number;
  inputTokens?: number;
  outputTokens?: number;
}

@Injectable()
export class LogService {
  private logs: LogEntry[] = [];
  private readonly max = 500;

  push(entry: LogEntry) {
    this.logs.unshift(entry);
    if (this.logs.length > this.max) this.logs.length = this.max;
  }

  list(): LogEntry[] {
    return this.logs;
  }

  clear() {
    this.logs = [];
  }

  /**
   * 获取指定 Provider 的最近日志
   */
  getRecentLogsByProvider(providerId: string, limit: number = 20): LogEntry[] {
    return this.logs
      .filter(log => log.attempts.some(a => a.provider === providerId))
      .slice(0, limit);
  }

  /**
   * 获取指定 Provider 的所有成功尝试的延迟
   */
  getLatenciesByProvider(providerId: string, limit: number = 20): number[] {
    return this.logs
      .filter(log => log.attempts.some(a => a.provider === providerId && a.ok))
      .slice(0, limit)
      .map(log => {
        const attempt = log.attempts.find(a => a.provider === providerId);
        return attempt?.ms || 0;
      })
      .filter(ms => ms > 0);
  }
}
