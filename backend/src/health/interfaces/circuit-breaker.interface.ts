/**
 * 熔断器配置
 */
export interface CircuitBreakerConfig {
  /** 滑动窗口大小（请求数） */
  windowSize: number;
  /** 触发熔断的失败率阈值（0-1） */
  failureRateThreshold: number;
  /** 最小请求数，未达到不触发熔断 */
  minRequestThreshold: number;
  /** 熔断持续时间（毫秒） */
  breakDuration: number;
  /** 半开状态下成功次数阈值 */
  halfOpenSuccessThreshold: number;
  /** 半开状态下失败立即熔断 */
  breakOnFailureInHalfOpen: boolean;
}

/**
 * 默认熔断器配置
 */
export const DEFAULT_CIRCUIT_BREAKER_CONFIG: CircuitBreakerConfig = {
  windowSize: 10,
  failureRateThreshold: 0.5,
  minRequestThreshold: 5,
  breakDuration: 30000,
  halfOpenSuccessThreshold: 2,
  breakOnFailureInHalfOpen: true,
};

/**
 * 请求记录（用于滑动窗口）
 */
export interface RequestRecord {
  providerId: string;
  success: boolean;
  timestamp: number;
  latency: number;
}

/**
 * 熔断器状态
 */
export interface CircuitBreaker {
  providerId: string;
  state: 'closed' | 'half_open' | 'open';
  failureCount: number;
  successCountInHalfOpen: number;
  requestHistory: RequestRecord[];
  openedAt?: number;
  lastStateChangeAt: number;
}
