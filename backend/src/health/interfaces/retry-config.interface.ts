/**
 * 重试策略配置
 */
export interface RetryConfig {
  /** 最大重试次数 */
  maxRetries: number;
  /** 基础延迟（毫秒） */
  baseDelay: number;
  /** 最大延迟（毫秒） */
  maxDelay: number;
  /** 指数退避因子 */
  backoffFactor: number;
  /** 可重试的状态码 */
  retryableStatusCodes: number[];
}

/**
 * 默认重试配置
 */
export const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 2,
  baseDelay: 500,
  maxDelay: 10000,
  backoffFactor: 2,
  retryableStatusCodes: [429, 500, 502, 503, 504],
};

/**
 * 重试结果
 */
export interface RetryResult<T> {
  success: boolean;
  data?: T;
  attempts: number;
  error?: any;
}