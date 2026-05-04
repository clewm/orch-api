import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '../config/config.service';
import { HealthService } from './health.service';

@Injectable()
export class HealthScheduler implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('HealthScheduler');
  private intervalId: NodeJS.Timeout | null = null;
  private readonly checkInterval = 30000; // 默认 30 秒

  constructor(
    private readonly configService: ConfigService,
    private readonly healthService: HealthService,
  ) {}

  onModuleInit() {
    this.startScheduler();
  }

  onModuleDestroy() {
    this.stopScheduler();
  }

  /**
   * 启动定时调度器
   */
  private startScheduler() {
    const config = this.configService.getStabilityConfig();

    if (!config.enabled || !config.healthCheck.enabled) {
      this.logger.log('Health check scheduler is disabled');
      return;
    }

    const interval = config.healthCheck.interval || this.checkInterval;

    this.logger.log(`Starting health check scheduler, interval: ${interval}ms`);

    this.intervalId = setInterval(async () => {
      try {
        await this.performHealthCheck();
      } catch (error) {
        this.logger.error('Health check error:', error);
      }
    }, interval);
  }

  /**
   * 停止定时调度器
   */
  private stopScheduler() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      this.logger.log('Health check scheduler stopped');
    }
  }

  /**
   * 执行健康检查
   */
  private async performHealthCheck() {
    const startTime = Date.now();
    this.logger.debug('Starting scheduled health check');

    try {
      const results = await this.healthService.checkAllProviders();

      // 检查是否有 Provider 需要自动恢复
      for (const [providerId, result] of results) {
        const state = this.healthService.getHealthState(providerId);
        if (state?.circuitState === 'open') {
          // 尝试进入半开状态
          const canProbe = this.healthService.tryHalfOpen(providerId);
          if (canProbe) {
            this.logger.log(`Provider ${providerId} entering half-open state for recovery probe`);
          }
        }
      }

      const duration = Date.now() - startTime;
      this.logger.debug(`Health check completed in ${duration}ms`);

      // 统计结果
      const successCount = Array.from(results.values()).filter(r => r.success).length;
      this.logger.log(`Health check: ${successCount}/${results.size} providers healthy`);
    } catch (error) {
      this.logger.error('Health check failed:', error);
    }
  }

  /**
   * 重新启动调度器（配置更新后调用）
   */
  restart() {
    this.stopScheduler();
    this.startScheduler();
  }
}