/**
 * Provider 健康状态枚举
 */
export enum ProviderHealthStatus {
  /** 健康，可正常路由 */
  HEALTHY = 'healthy',
  /** 警告，延迟过高或成功率下降 */
  DEGRADED = 'degraded',
  /** 熔断中，已从路由池摘除 */
  CIRCUIT_OPEN = 'circuit_open',
  /** 手动禁用 */
  DISABLED = 'disabled',
}

/**
 * 熔断器状态枚举
 */
export enum CircuitBreakerState {
  CLOSED = 'closed',
  HALF_OPEN = 'half_open',
  OPEN = 'open',
}

/**
 * 健康指标
 */
export interface HealthMetrics {
  successRate: number;
  avgLatency: number;
  p95Latency: number;
  totalChecks: number;
  consecutiveFailures: number;
  lastSuccessAt?: number;
  lastFailureAt?: number;
}

/**
 * Provider 健康状态
 */
export interface ProviderHealthState {
  providerId: string;
  status: ProviderHealthStatus;
  metrics: HealthMetrics;
  circuitState: CircuitBreakerState;
  circuitOpenedAt?: number;
  nextCheckAt: number;
  disabledReason?: string;
}

/**
 * 健康检查结果
 */
export interface HealthCheckResult {
  providerId: string;
  success: boolean;
  latency?: number;
  statusCode?: number;
  rateLimited?: boolean;  // 是否限流（429）
  authError?: boolean;    // 是否认证错误（401/403）
  error?: string;
  timestamp: number;
}