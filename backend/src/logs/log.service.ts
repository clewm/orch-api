import { Injectable } from '@nestjs/common';

export interface LogEntry {
  id: string;
  ts: number;
  endpoint: string;
  provider?: string;
  model?: string;
  attempts: { provider: string; ok: boolean; status?: number; error?: string; ms: number }[];
  ok: boolean;
  status: number;
  ms: number;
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
}
