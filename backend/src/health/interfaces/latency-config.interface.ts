/**
 * 延迟阈值配置
 */
export interface LatencyThresholds {
  /** 超过此延迟降权（毫秒） */
  warnThreshold: number;
  /** 超过此延迟不推荐使用（毫秒） */
  maxThreshold: number;
  /** 滑动窗口大小（请求数） */
  windowSize: number;
}

/**
 * 延迟感知路由配置
 */
export interface LatencyAwareConfig {
  /** 是否启用延迟感知 */
  enabled: boolean;
  /** 阈值配置 */
  thresholds: LatencyThresholds;
  /** 降权因子（延迟超标时权重乘数） */
  weightAdjustmentFactor: number;
}

/**
 * 默认延迟感知配置
 */
export const DEFAULT_LATENCY_AWARE_CONFIG: LatencyAwareConfig = {
  enabled: true,
  thresholds: {
    warnThreshold: 5000,
    maxThreshold: 15000,
    windowSize: 20,
  },
  weightAdjustmentFactor: 0.5,
};
