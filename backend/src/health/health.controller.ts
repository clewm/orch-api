import { Controller, Get, Post, Put, Body, Param, Query } from '@nestjs/common';
import { HealthService } from './health.service';
import { LatencyTrackerService } from './latency-tracker.service';
import { ConfigService } from '../config/config.service';
import { CircuitBreakerState, ProviderHealthStatus } from './interfaces';

@Controller('admin')
export class HealthController {
  constructor(
    private readonly healthService: HealthService,
    private readonly latencyTracker: LatencyTrackerService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * 获取所有 Provider 的健康状态总览
   */
  @Get('health')
  async getHealthOverview() {
    const providers = this.configService.getProviders();
    const timestamp = Date.now();

    const providerStates = providers.map(provider => {
      const state = this.healthService.getHealthState(provider.id);
      const metrics = this.healthService.getHealthMetrics(provider.id);

      return {
        id: provider.id,
        name: provider.name,
        enabled: provider.enabled !== false,
        status: state?.status || ProviderHealthStatus.HEALTHY,
        metrics,
        circuitBreaker: {
          state: state?.circuitState || CircuitBreakerState.CLOSED,
          failureCount: state?.consecutiveFailures || 0,
          openedAt: state?.circuitOpenedAt,
          nextRecoveryAt: state?.circuitState === CircuitBreakerState.OPEN
            ? this.healthService.getNextCheckTime(provider.id)
            : undefined,
        },
      };
    });

    // 统计摘要
    const summary = {
      total: providerStates.length,
      healthy: providerStates.filter(p => p.status === ProviderHealthStatus.HEALTHY).length,
      degraded: providerStates.filter(p => p.status === ProviderHealthStatus.DEGRADED).length,
      circuitOpen: providerStates.filter(p => p.status === ProviderHealthStatus.CIRCUIT_OPEN).length,
      disabled: providerStates.filter(p => p.status === ProviderHealthStatus.DISABLED).length,
    };

    return {
      timestamp,
      enabled: this.configService.isStabilityEnabled(),
      providers: providerStates,
      summary,
    };
  }

  /**
   * 获取单个 Provider 的详细健康状态
   */
  @Get('health/:providerId')
  async getProviderHealth(@Param('providerId') providerId: string) {
    const provider = this.configService.getProviders().find(p => p.id === providerId);
    if (!provider) {
      return { error: 'Provider not found' };
    }

    const state = this.healthService.getHealthState(providerId);
    const metrics = this.healthService.getHealthMetrics(providerId);
    const latencySummary = this.latencyTracker.getLatencySummary();
    const latencyStats = latencySummary.providers.find(p => p.providerId === providerId);

    return {
      providerId,
      name: provider.name,
      enabled: provider.enabled !== false,
      status: state?.status || ProviderHealthStatus.HEALTHY,
      circuitBreaker: {
        state: state?.circuitState || CircuitBreakerState.CLOSED,
        config: this.healthService.getCircuitBreakerConfig(),
        openedAt: state?.circuitOpenedAt,
        disabledReason: state?.disabledReason,
      },
      metrics: {
        ...metrics,
        latencyStats,
      },
    };
  }

  /**
   * 手动禁用 Provider
   */
  @Post('health/:providerId/disable')
  async disableProvider(
    @Param('providerId') providerId: string,
    @Body() body: { reason?: string },
  ) {
    const provider = this.configService.getProviders().find(p => p.id === providerId);
    if (!provider) {
      return { error: 'Provider not found' };
    }

    this.healthService.disableProvider(providerId, body.reason || 'Manual disable');
    return { success: true, message: `Provider ${providerId} disabled` };
  }

  /**
   * 手动启用 Provider
   */
  @Post('health/:providerId/enable')
  async enableProvider(@Param('providerId') providerId: string) {
    const provider = this.configService.getProviders().find(p => p.id === providerId);
    if (!provider) {
      return { error: 'Provider not found' };
    }

    this.healthService.enableProvider(providerId);
    return { success: true, message: `Provider ${providerId} enabled` };
  }

  /**
   * 重置熔断器
   */
  @Post('health/:providerId/reset-circuit')
  async resetCircuitBreaker(@Param('providerId') providerId: string) {
    const provider = this.configService.getProviders().find(p => p.id === providerId);
    if (!provider) {
      return { error: 'Provider not found' };
    }

    this.healthService.resetCircuitBreaker(providerId);
    return { success: true, message: `Circuit breaker reset for provider ${providerId}` };
  }

  /**
   * 获取稳定性配置
   */
  @Get('stability/config')
  async getStabilityConfig() {
    return this.configService.getStabilityConfig();
  }

  /**
   * 更新稳定性配置
   */
  @Put('stability/config')
  async updateStabilityConfig(@Body() body: any) {
    const updated = this.configService.saveStabilityConfig(body);
    return { success: true, config: updated };
  }

  /**
   * 触发立即健康检查
   */
  @Post('health/check-now')
  async checkNow() {
    const results = await this.healthService.checkAllProviders();
    return {
      success: true,
      results: Array.from(results.entries()).map(([providerId, result]) => ({
        providerId,
        ...result,
      })),
    };
  }

  /**
   * 获取延迟统计
   */
  @Get('stability/latency')
  async getLatencyStats() {
    return this.latencyTracker.getLatencySummary();
  }
}