/**
 * 健康状态概览响应
 */
export class HealthOverviewResponse {
  timestamp: number;
  enabled: boolean;
  providers: ProviderHealthStatus[];
  summary: HealthSummary;
}

export interface ProviderHealthStatus {
  id: string;
  name: string;
  enabled: boolean;
  status: string;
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
  state: string;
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

/**
 * 禁用 Provider 请求
 */
export class DisableProviderDto {
  reason?: string;
}