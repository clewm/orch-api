import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api, ProviderHealthStatus, LatencyStats, StabilityConfig } from '../api';

// 状态颜色映射
const statusColors = {
  healthy: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', border: 'border-emerald-500/30', dot: 'bg-emerald-500' },
  degraded: { bg: 'bg-yellow-500/20', text: 'text-yellow-400', border: 'border-yellow-500/30', dot: 'bg-yellow-500' },
  circuit_open: { bg: 'bg-red-500/20', text: 'text-red-400', border: 'border-red-500/30', dot: 'bg-red-500' },
  disabled: { bg: 'bg-neutral-500/20', text: 'text-neutral-400', border: 'border-neutral-500/30', dot: 'bg-neutral-500' },
};

// 熔断器状态颜色
const circuitColors = {
  closed: { text: 'text-emerald-400', label: '正常' },
  half_open: { text: 'text-yellow-400', label: '探测中' },
  open: { text: 'text-red-400', label: '熔断中' },
};

// ──────────────── Provider 健康卡片 ────────────────
function ProviderHealthCard({
  provider,
  latencyStats,
  onDisable,
  onEnable,
  onResetCircuit,
  isChecking,
}: {
  provider: ProviderHealthStatus;
  latencyStats?: { avgLatency: number; p95Latency: number; adjustedWeightFactor: number };
  onDisable: () => void;
  onEnable: () => void;
  onResetCircuit: () => void;
  isChecking?: boolean;
}) {
  const { t } = useTranslation();
  const colors = statusColors[provider.status] || statusColors.healthy;
  const circuit = circuitColors[provider.circuitBreaker.state] || circuitColors.closed;

  const formatTime = (ts?: number) => {
    if (!ts) return '-';
    const date = new Date(ts);
    return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  const formatLatency = (ms: number) => {
    if (ms === 0) return '-';
    if (ms < 1000) return `${Math.round(ms)}ms`;
    return `${(ms / 1000).toFixed(1)}s`;
  };

  return (
    <div className={`card p-5 border ${colors.border} ${isChecking ? 'ring-2 ring-blue-500/50' : ''}`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <span className={`w-3 h-3 rounded-full ${isChecking ? 'bg-blue-400 animate-pulse' : colors.dot} ${provider.status === 'healthy' && !isChecking ? 'animate-pulse' : ''}`} />
          <div>
            <h3 className="font-medium text-text">{provider.name}</h3>
            <span className={`text-xs ${colors.text}`}>
              {isChecking ? '探测中...' :
               provider.status === 'healthy' ? '健康' :
               provider.status === 'degraded' ? '性能下降' :
               provider.status === 'circuit_open' ? '熔断中' : '已禁用'}
            </span>
          </div>
        </div>

        {/* 熔断状态 */}
        <div className={`text-xs px-2 py-1 rounded-md ${circuit.text} bg-current/10`}>
          {isChecking ? '探测中' : `熔断: ${circuit.label}`}
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        <div className="bg-neutral-800/50 rounded-lg p-3 text-center">
          <div className="text-lg font-semibold text-text">
            {provider.metrics.successRate === 0 ? '-' : `${Math.round(provider.metrics.successRate * 100)}%`}
          </div>
          <div className="text-xs text-muted mt-1">成功率</div>
        </div>
        <div className="bg-neutral-800/50 rounded-lg p-3 text-center">
          <div className="text-lg font-semibold text-text">
            {formatLatency(provider.metrics.avgLatency)}
          </div>
          <div className="text-xs text-muted mt-1">平均延迟</div>
        </div>
        <div className="bg-neutral-800/50 rounded-lg p-3 text-center">
          <div className="text-lg font-semibold text-text">
            {provider.metrics.totalChecks || 0}
          </div>
          <div className="text-xs text-muted mt-1">请求数</div>
        </div>
      </div>

      {/* Latency Stats */}
      {latencyStats && (
        <div className="mb-4 p-3 bg-neutral-800/30 rounded-lg">
          <div className="text-xs text-muted mb-2">延迟统计</div>
          <div className="flex justify-between text-sm">
            <span className="text-neutral-400">平均延迟</span>
            <span className="text-text">{formatLatency(latencyStats.avgLatency)}</span>
          </div>
          <div className="flex justify-between text-sm mt-1">
            <span className="text-neutral-400">P95延迟</span>
            <span className="text-text">{formatLatency(latencyStats.p95Latency)}</span>
          </div>
          <div className="flex justify-between text-sm mt-1">
            <span className="text-neutral-400">权重因子</span>
            <span className={`${latencyStats.adjustedWeightFactor < 1 ? 'text-yellow-400' : 'text-text'}`}>
              {(latencyStats.adjustedWeightFactor * 100).toFixed(0)}%
            </span>
          </div>
        </div>
      )}

      {/* Last Events */}
      <div className="flex justify-between text-xs text-muted mb-4">
        <span>最后成功: {formatTime(provider.metrics.lastSuccessAt)}</span>
        <span>最后失败: {formatTime(provider.metrics.lastFailureAt)}</span>
      </div>

      {/* Actions */}
      <div className="flex gap-2 pt-3 border-t border-neutral-700/50">
        {provider.status === 'disabled' ? (
          <button
            onClick={onEnable}
            className="flex-1 text-xs py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 transition-colors"
          >
            启用
          </button>
        ) : (
          <button
            onClick={onDisable}
            className="flex-1 text-xs py-2 rounded-lg bg-red-600/80 hover:bg-red-600 transition-colors"
          >
            禁用
          </button>
        )}
        <button
          onClick={onResetCircuit}
          className="flex-1 text-xs py-2 rounded-lg bg-neutral-600 hover:bg-neutral-500 transition-colors"
        >
          重置熔断
        </button>
      </div>
    </div>
  );
}

// ──────────────── 配置面板 ────────────────
function ConfigPanel({ config, onSave }: { config: StabilityConfig; onSave: (c: Partial<StabilityConfig>) => void }) {
  const { t } = useTranslation();
  const [localConfig, setLocalConfig] = useState(config);

  useEffect(() => {
    setLocalConfig(config);
  }, [config]);

  const handleSave = () => {
    onSave(localConfig);
  };

  const updateConfig = (path: string, value: any) => {
    const keys = path.split('.');
    setLocalConfig((prev: any) => {
      const newConfig = { ...prev };
      let obj = newConfig;
      for (let i = 0; i < keys.length - 1; i++) {
        obj = obj[keys[i]];
      }
      obj[keys[keys.length - 1]] = value;
      return newConfig;
    });
  };

  return (
    <div className="card p-5">
      <h3 className="font-medium text-text mb-4">稳定性配置</h3>

      {/* 开关 */}
      <div className="flex items-center justify-between mb-6 pb-4 border-b border-neutral-700/50">
        <div>
          <div className="text-sm text-text">启用稳定性功能</div>
          <div className="text-xs text-muted mt-1">健康检查、熔断器、延迟感知、重试策略</div>
        </div>
        <button
          onClick={() => updateConfig('enabled', !localConfig.enabled)}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
            localConfig.enabled ? 'bg-emerald-500' : 'bg-neutral-700'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full transition-transform ${
              localConfig.enabled ? 'translate-x-6 bg-white' : 'translate-x-1 bg-neutral-400'
            }`}
          />
        </button>
      </div>

      {localConfig.enabled && (
        <>
          {/* 熔断器配置 */}
          <div className="mb-6">
            <h4 className="text-xs text-muted uppercase tracking-wider mb-3">熔断器</h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted">窗口大小</label>
                <input
                  type="number"
                  value={localConfig.circuitBreaker.windowSize}
                  onChange={(e) => updateConfig('circuitBreaker.windowSize', parseInt(e.target.value) || 0)}
                  className="input mt-1"
                  min="1"
                />
              </div>
              <div>
                <label className="text-xs text-muted">失败率阈值</label>
                <input
                  type="number"
                  value={localConfig.circuitBreaker.failureRateThreshold * 100}
                  onChange={(e) => updateConfig('circuitBreaker.failureRateThreshold', parseFloat(e.target.value) / 100 || 0)}
                  className="input mt-1"
                  step="0.01"
                  min="0"
                  max="100"
                />
              </div>
              <div>
                <label className="text-xs text-muted">最小请求数</label>
                <input
                  type="number"
                  value={localConfig.circuitBreaker.minRequestThreshold}
                  onChange={(e) => updateConfig('circuitBreaker.minRequestThreshold', parseInt(e.target.value) || 0)}
                  className="input mt-1"
                  min="1"
                />
              </div>
              <div>
                <label className="text-xs text-muted">熔断持续时间 (ms)</label>
                <input
                  type="number"
                  value={localConfig.circuitBreaker.breakDuration}
                  onChange={(e) => updateConfig('circuitBreaker.breakDuration', parseInt(e.target.value) || 0)}
                  className="input mt-1"
                  min="1000"
                />
              </div>
            </div>
          </div>

          {/* 延迟感知配置 */}
          <div className="mb-6">
            <h4 className="text-xs text-muted uppercase tracking-wider mb-3">延迟感知</h4>
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-text">启用延迟感知</span>
              <button
                onClick={() => updateConfig('latencyAware.enabled', !localConfig.latencyAware.enabled)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  localConfig.latencyAware.enabled ? 'bg-emerald-500' : 'bg-neutral-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full transition-transform ${
                    localConfig.latencyAware.enabled ? 'translate-x-6 bg-white' : 'translate-x-1 bg-neutral-400'
                  }`}
                />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted">警告阈值 (ms)</label>
                <input
                  type="number"
                  value={localConfig.latencyAware.thresholds.warnThreshold}
                  onChange={(e) => updateConfig('latencyAware.thresholds.warnThreshold', parseInt(e.target.value) || 0)}
                  className="input mt-1"
                  min="0"
                />
              </div>
              <div>
                <label className="text-xs text-muted">最大阈值 (ms)</label>
                <input
                  type="number"
                  value={localConfig.latencyAware.thresholds.maxThreshold}
                  onChange={(e) => updateConfig('latencyAware.thresholds.maxThreshold', parseInt(e.target.value) || 0)}
                  className="input mt-1"
                  min="0"
                />
              </div>
            </div>
          </div>

          {/* 重试配置 */}
          <div className="mb-6">
            <h4 className="text-xs text-muted uppercase tracking-wider mb-3">重试策略</h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted">最大重试次数</label>
                <input
                  type="number"
                  value={localConfig.retry.maxRetries}
                  onChange={(e) => updateConfig('retry.maxRetries', parseInt(e.target.value) || 0)}
                  className="input mt-1"
                  min="0"
                />
              </div>
              <div>
                <label className="text-xs text-muted">基础延迟 (ms)</label>
                <input
                  type="number"
                  value={localConfig.retry.baseDelay}
                  onChange={(e) => updateConfig('retry.baseDelay', parseInt(e.target.value) || 0)}
                  className="input mt-1"
                  min="0"
                />
              </div>
            </div>
          </div>

          <button
            onClick={handleSave}
            className="w-full btn-primary py-2"
          >
            保存配置
          </button>
        </>
      )}
    </div>
  );
}

// ──────────────── 主组件 ────────────────
export default function StabilityPage() {
  const { t } = useTranslation();
  const [healthOverview, setHealthOverview] = useState<{
    timestamp: number;
    enabled: boolean;
    providers: ProviderHealthStatus[];
    summary: { total: number; healthy: number; degraded: number; circuitOpen: number; disabled: number };
  } | null>(null);
  const [latencyStats, setLatencyStats] = useState<LatencyStats | null>(null);
  const [config, setConfig] = useState<StabilityConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [checkingProviders, setCheckingProviders] = useState<string[]>([]);
  const [showConfig, setShowConfig] = useState(false);

  const loadData = async () => {
    try {
      const [health, latency, stabilityConfig] = await Promise.all([
        api.getHealthOverview(),
        api.getLatencyStats(),
        api.getStabilityConfig(),
      ]);
      setHealthOverview(health);
      setLatencyStats(latency);
      setConfig(stabilityConfig);
    } catch (e) {
      console.error('Failed to load stability data:', e);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleDisable = async (providerId: string) => {
    try {
      await api.disableProvider(providerId, 'Manual disable from UI');
      loadData();
    } catch (e) {
      console.error('Failed to disable provider:', e);
    }
  };

  const handleEnable = async (providerId: string) => {
    try {
      await api.enableProvider(providerId);
      loadData();
    } catch (e) {
      console.error('Failed to enable provider:', e);
    }
  };

  const handleResetCircuit = async (providerId: string) => {
    try {
      await api.resetCircuitBreaker(providerId);
      loadData();
    } catch (e) {
      console.error('Failed to reset circuit:', e);
    }
  };

  const handleCheckHealth = async () => {
    if (!healthOverview) return;
    setChecking(true);
    // 显示所有 provider 正在被探测
    setCheckingProviders(healthOverview.providers.map(p => p.id));
    try {
      const result = await api.checkHealthNow();
      // 探测完成后隐藏指示器
      setCheckingProviders([]);
      // 刷新数据
      setTimeout(() => {
        loadData();
        setChecking(false);
      }, 300);
    } catch (e) {
      console.error('Failed to check health:', e);
      setCheckingProviders([]);
      setChecking(false);
    }
  };

  const handleSaveConfig = async (newConfig: Partial<StabilityConfig>) => {
    try {
      await api.updateStabilityConfig(newConfig);
      loadData();
    } catch (e) {
      console.error('Failed to save config:', e);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="w-10 h-10 mx-auto mb-4 border-2 border-neutral-500 border-t-neutral-700 rounded-full animate-spin" />
          <p className="text-muted">正在加载稳定性数据...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-text">稳定性监控</h2>
          <p className="text-sm text-muted mt-1">监控 Provider 健康状态、熔断器、延迟统计</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleCheckHealth}
            disabled={checking}
            className="px-3 py-1.5 text-sm rounded-lg bg-neutral-700 hover:bg-neutral-600 transition-colors disabled:opacity-50"
          >
            {checking ? '探测中...' : '立即探测（消耗少量token）'}
          </button>
          <button
            onClick={() => setShowConfig(!showConfig)}
            className="px-3 py-1.5 text-sm rounded-lg bg-neutral-700 hover:bg-neutral-600 transition-colors"
          >
            {showConfig ? '隐藏配置' : '配置'}
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      {healthOverview && (
        <div className="grid grid-cols-5 gap-4 mb-6">
          <div className="card p-4 text-center">
            <div className="text-2xl font-semibold text-text">{healthOverview.summary.total}</div>
            <div className="text-xs text-muted mt-1">总计</div>
          </div>
          <div className="card p-4 text-center border-emerald-500/30">
            <div className="text-2xl font-semibold text-emerald-400">{healthOverview.summary.healthy}</div>
            <div className="text-xs text-muted mt-1">健康</div>
          </div>
          <div className="card p-4 text-center border-yellow-500/30">
            <div className="text-2xl font-semibold text-yellow-400">{healthOverview.summary.degraded}</div>
            <div className="text-xs text-muted mt-1">性能下降</div>
          </div>
          <div className="card p-4 text-center border-red-500/30">
            <div className="text-2xl font-semibold text-red-400">{healthOverview.summary.circuitOpen}</div>
            <div className="text-xs text-muted mt-1">熔断中</div>
          </div>
          <div className="card p-4 text-center border-neutral-500/30">
            <div className="text-2xl font-semibold text-neutral-400">{healthOverview.summary.disabled}</div>
            <div className="text-xs text-muted mt-1">已禁用</div>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-auto">
        <div className={`flex gap-6 ${showConfig ? 'grid grid-cols-3' : ''}`}>
          {/* Provider Cards */}
          <div className={`${showConfig ? 'col-span-2' : ''}`}>
            {healthOverview && healthOverview.providers.length > 0 ? (
              <div className="grid grid-cols-2 gap-4">
                {healthOverview.providers.map((provider) => {
                  const latency = latencyStats?.providers.find(p => p.providerId === provider.id);
                  const isChecking = checkingProviders.includes(provider.id);
                  return (
                    <ProviderHealthCard
                      key={provider.id}
                      provider={provider}
                      latencyStats={latency ? {
                        avgLatency: latency.avgLatency,
                        p95Latency: latency.p95Latency,
                        adjustedWeightFactor: latency.adjustedWeightFactor,
                      } : undefined}
                      onDisable={() => handleDisable(provider.id)}
                      onEnable={() => handleEnable(provider.id)}
                      onResetCircuit={() => handleResetCircuit(provider.id)}
                      isChecking={isChecking}
                    />
                  );
                })}
              </div>
            ) : (
              <div className="card p-8 text-center">
                <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-neutral-800 flex items-center justify-center">
                  <svg className="w-8 h-8 text-neutral-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                </div>
                <p className="text-muted mb-2">暂无 Provider 数据</p>
                <p className="text-xs text-neutral-600">请先在「提供商」页面添加 Provider</p>
              </div>
            )}
          </div>

          {/* Config Panel */}
          {showConfig && config && (
            <ConfigPanel config={config} onSave={handleSaveConfig} />
          )}
        </div>
      </div>
    </div>
  );
}