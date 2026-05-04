import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '../config/config.service';
import { RetryConfig, RetryResult } from './interfaces';

@Injectable()
export class RetryStrategyService {
  private readonly logger = new Logger('RetryStrategyService');

  constructor(private readonly configService: ConfigService) {}

  /**
   * 获取重试配置
   */
  getConfig(): RetryConfig {
    return this.configService.getStabilityConfig().retry;
  }

  /**
   * 判断错误是否可重试
   */
  isRetryable(error: any): boolean {
    const config = this.getConfig();

    // 检查状态码
    if (error?.status && config.retryableStatusCodes.includes(error.status)) {
      return true;
    }

    // 检查错误类型
    if (error?.code === 'ECONNRESET' || error?.code === 'ETIMEDOUT' || error?.code === 'ENOTFOUND') {
      return true;
    }

    // 检查错误消息
    const errorMessage = error?.message?.toLowerCase() || '';
    if (errorMessage.includes('timeout') || errorMessage.includes('connection')) {
      return true;
    }

    return false;
  }

  /**
   * 分类错误
   */
  classifyError(error: any): string {
    if (!error) return 'unknown';

    if (error?.status === 429) return 'rate_limit';
    if (error?.status === 401 || error?.status === 403) return 'auth';
    if (error?.status === 400) return 'bad_request';
    if (error?.status >= 500) return 'server_error';
    if (error?.code === 'ECONNRESET' || error?.code === 'ETIMEDOUT') return 'network';
    if (error?.message?.toLowerCase().includes('timeout')) return 'timeout';

    return 'unknown';
  }

  /**
   * 判断是否应该重试
   */
  shouldRetry(attemptCount: number, error: any): boolean {
    const config = this.getConfig();

    // 达到最大重试次数
    if (attemptCount >= config.maxRetries) {
      return false;
    }

    // 不可重试的错误类型
    const errorType = this.classifyError(error);
    if (errorType === 'auth' || errorType === 'bad_request') {
      return false;
    }

    // 检查状态码
    return this.isRetryable(error);
  }

  /**
   * 计算重试延迟（指数退避 + 抖动）
   */
  calculateRetryDelay(attemptCount: number): number {
    const config = this.getConfig();

    // 基础延迟 * 指数因子 ^ 尝试次数
    const exponentialDelay = config.baseDelay * Math.pow(config.backoffFactor, attemptCount);

    // 添加随机抖动 (0-30%)
    const jitter = exponentialDelay * Math.random() * 0.3;

    // 限制最大延迟
    return Math.min(exponentialDelay + jitter, config.maxDelay);
  }

  /**
   * 执行带重试的操作
   */
  async executeWithRetry<T>(
    operation: () => Promise<T>,
    context: {
      providerId: string;
      onRetry?: (attempt: number, delay: number) => void;
    },
  ): Promise<RetryResult<T>> {
    const config = this.getConfig();

    for (let attempt = 1; attempt <= config.maxRetries + 1; attempt++) {
      try {
        const data = await operation();
        return {
          success: true,
          data,
          attempts: attempt,
        };
      } catch (error: any) {
        // 最后一次尝试失败
        if (attempt > config.maxRetries) {
          this.logger.debug(`All retries exhausted for provider: ${context.providerId}`);
          return {
            success: false,
            attempts: attempt,
            error,
          };
        }

        // 判断是否应该重试
        if (!this.shouldRetry(attempt, error)) {
          this.logger.debug(`Non-retryable error for provider: ${context.providerId}, type: ${this.classifyError(error)}`);
          return {
            success: false,
            attempts: attempt,
            error,
          };
        }

        // 计算延迟并等待
        const delay = this.calculateRetryDelay(attempt);
        context.onRetry?.(attempt, delay);

        this.logger.debug(`Retrying provider: ${context.providerId}, attempt: ${attempt}, delay: ${Math.round(delay)}ms`);

        await this.sleep(delay);
      }
    }

    // 理论上不会到达这里
    return {
      success: false,
      attempts: config.maxRetries + 1,
      error: new Error('Unexpected error in retry loop'),
    };
  }

  /**
   * 延迟函数
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}