import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { ConfigService } from '../config/config.service';
import { LogService } from '../logs/log.service';
import { LatencyAwareConfig } from './interfaces';

@Injectable()
export class LatencyTrackerService {
  constructor(
    private readonly configService: ConfigService,
    @Inject(forwardRef(() => LogService))
    private readonly logService: LogService,
  ) {}

  /**
   * 获取延迟感知配置
   */
  getConfig(): LatencyAwareConfig {
    return this.configService.getStabilityConfig().latencyAware;
  }

  /**
   * 获取指定 Provider 的延迟历史
   */
  getLatencyHistory(providerId: string): number[] {
    const config = this.getConfig();
    return this.logService.getLatenciesByProvider(providerId, config.thresholds.windowSize);
  }

  /**
   * 计算平均延迟
   */
  getAverageLatency(providerId: string): number {
    const history = this.getLatencyHistory(providerId);
    if (history.length === 0) return 0;
    return history.reduce((sum, ms) => sum + ms, 0) / history.length;
  }

  /**
   * 计算 P95 延迟
   */
  getP95Latency(providerId: string): number {
    const history = this.getLatencyHistory(providerId);
    if (history.length === 0) return 0;

    const sorted = [...history].sort((a, b) => a - b);
    const p95Index = Math.floor(sorted.length * 0.95);
    return sorted[p95Index] || 0;
  }

  /**
   * 检查延迟是否超过警告阈值
   */
  isLatencyWarning(providerId: string): boolean {
    const config = this.getConfig();
    const avgLatency = this.getAverageLatency(providerId);
    return avgLatency > config.thresholds.warnThreshold;
  }

  /**
   * 检查延迟是否超过最大阈值
   */
  isLatencyExcessive(providerId: string): boolean {
    const config = this.getConfig();
    const avgLatency = this.getAverageLatency(providerId);
    return avgLatency > config.thresholds.maxThreshold;
  }

  /**
   * 计算延迟调整后的权重
   * @param baseWeight 原始权重 (0-100)
   * @param providerId Provider ID
   * @returns 调整后的权重
   */
  calculateLatencyAdjustedWeight(baseWeight: number, providerId: string): number {
    const config = this.getConfig();

    if (!config.enabled) {
      return baseWeight;
    }

    // 没有历史数据，保持原权重
    const history = this.getLatencyHistory(providerId);
    if (history.length === 0) {
      return baseWeight;
    }

    const avgLatency = this.getAverageLatency(providerId);

    // 超过最大阈值，完全降权
    if (avgLatency > config.thresholds.maxThreshold) {
      return 0;
    }

    // 超过警告阈值，按比例降权
    if (avgLatency > config.thresholds.warnThreshold) {
      const excess = (avgLatency - config.thresholds.warnThreshold) / config.thresholds.warnThreshold;
      const penalty = 1 - Math.min(excess * config.weightAdjustmentFactor, 0.9); // 最高降权 90%
      return Math.round(baseWeight * penalty);
    }

    return baseWeight;
  }

  /**
   * 获取所有 Provider 按延迟排序
   */
  getProvidersSortedByLatency(): Array<{ providerId: string; avgLatency: number }> {
    const providers = this.configService.getProviders();
    return providers
      .filter(p => p.enabled !== false)
      .map(p => ({
        providerId: p.id,
        avgLatency: this.getAverageLatency(p.id),
      }))
      .sort((a, b) => a.avgLatency - b.avgLatency);
  }

  /**
   * 获取延迟统计摘要
   */
  getLatencySummary(): {
    enabled: boolean;
    thresholds: { warnThreshold: number; maxThreshold: number };
    providers: Array<{
      providerId: string;
      avgLatency: number;
      p95Latency: number;
      isWarning: boolean;
      isExcessive: boolean;
      adjustedWeightFactor: number;
    }>;
  } {
    const config = this.getConfig();
    const providers = this.configService.getProviders();

    return {
      enabled: config.enabled,
      thresholds: config.thresholds,
      providers: providers
        .filter(p => p.enabled !== false)
        .map(p => {
          const avgLatency = this.getAverageLatency(p.id);
          const p95Latency = this.getP95Latency(p.id);
          const isWarning = avgLatency > config.thresholds.warnThreshold;
          const isExcessive = avgLatency > config.thresholds.maxThreshold;

          // 计算调整因子（用于显示）
          let adjustedWeightFactor = 1;
          if (avgLatency > config.thresholds.maxThreshold) {
            adjustedWeightFactor = 0;
          } else if (avgLatency > config.thresholds.warnThreshold) {
            const excess = (avgLatency - config.thresholds.warnThreshold) / config.thresholds.warnThreshold;
            adjustedWeightFactor = 1 - Math.min(excess * config.weightAdjustmentFactor, 0.9);
          }

          return {
            providerId: p.id,
            avgLatency: Math.round(avgLatency),
            p95Latency: Math.round(p95Latency),
            isWarning,
            isExcessive,
            adjustedWeightFactor: Math.round(adjustedWeightFactor * 100) / 100,
          };
        }),
    };
  }
}
