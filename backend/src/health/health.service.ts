import { Injectable, Logger, OnModuleInit, Inject, forwardRef } from '@nestjs/common';
import { ConfigService } from '../config/config.service';
import { LogService } from '../logs/log.service';
import {
  ProviderHealthStatus,
  CircuitBreakerState,
  HealthMetrics,
  HealthCheckResult,
} from './interfaces';
import {
  CircuitBreakerConfig,
  RequestRecord,
} from './interfaces';

/**
 * Provider 内存中的运行时状态
 */
interface ProviderRuntimeState {
  providerId: string;
  status: ProviderHealthStatus;
  circuitState: CircuitBreakerState;
  requestHistory: RequestRecord[];
  consecutiveFailures: number;
  lastSuccessAt?: number;
  lastFailureAt?: number;
  circuitOpenedAt?: number;
  disabledReason?: string;
}

@Injectable()
export class HealthService implements OnModuleInit {
  private readonly logger = new Logger('HealthService');

  // 内存中的 Provider 运行时状态
  private runtimeStates = new Map<string, ProviderRuntimeState>();

  constructor(
    private readonly configService: ConfigService,
    @Inject(forwardRef(() => LogService))
    private readonly logService: LogService,
  ) {}

  onModuleInit() {
    this.loadPersistedStates();
  }

  /**
   * 从配置文件加载持久化的健康状态
   */
  private loadPersistedStates() {
    const persisted = this.configService.getAllProviderHealthStates();
    for (const [providerId, state] of Object.entries(persisted)) {
      this.runtimeStates.set(providerId, {
        providerId,
        status: state.status,
        circuitState: state.circuitState,
        requestHistory: [],
        consecutiveFailures: state.consecutiveFailures,
        lastSuccessAt: state.lastSuccessAt,
        lastFailureAt: state.lastFailureAt,
        circuitOpenedAt: state.circuitOpenedAt,
        disabledReason: state.disabledReason,
      });
      this.logger.log(`Loaded persisted health state for provider: ${providerId}, circuit: ${state.circuitState}`);
    }
  }

  /**
   * 持久化状态到配置文件
   */
  private persistState(providerId: string, state: ProviderRuntimeState) {
    this.configService.saveProviderHealthState(providerId, {
      providerId,
      status: state.status,
      circuitState: state.circuitState,
      consecutiveFailures: state.consecutiveFailures,
      lastSuccessAt: state.lastSuccessAt,
      lastFailureAt: state.lastFailureAt,
      circuitOpenedAt: state.circuitOpenedAt,
      disabledReason: state.disabledReason,
    });
  }

  /**
   * 获取或创建 Provider 运行时状态
   */
  private getOrCreateState(providerId: string): ProviderRuntimeState {
    let state = this.runtimeStates.get(providerId);
    if (!state) {
      state = {
        providerId,
        status: ProviderHealthStatus.HEALTHY,
        circuitState: CircuitBreakerState.CLOSED,
        requestHistory: [],
        consecutiveFailures: 0,
      };
      this.runtimeStates.set(providerId, state);
    }
    return state;
  }

  /**
   * 获取熔断器配置
   */
  getCircuitBreakerConfig(): CircuitBreakerConfig {
    return this.configService.getStabilityConfig().circuitBreaker;
  }

  /**
   * 获取所有 Provider 的健康状态
   */
  getAllHealthStates(): ProviderRuntimeState[] {
    return Array.from(this.runtimeStates.values());
  }

  /**
   * 获取单个 Provider 的健康状态
   */
  getHealthState(providerId: string): ProviderRuntimeState | undefined {
    return this.runtimeStates.get(providerId);
  }

  /**
   * 获取健康指标
   */
  getHealthMetrics(providerId: string): HealthMetrics {
    const state = this.getOrCreateState(providerId);
    const config = this.getCircuitBreakerConfig();

    // 使用 HealthService 内部的 requestHistory
    const requestHistory = state.requestHistory.slice(-config.windowSize);
    const totalRequests = requestHistory.length;
    const successRequests = requestHistory.filter(r => r.success).length;

    // 计算延迟统计
    const latencies = requestHistory.map(r => r.latency).filter(ms => ms > 0);
    const avgLatency = latencies.length > 0
      ? latencies.reduce((sum, ms) => sum + ms, 0) / latencies.length
      : 0;

    // 计算 P95 延迟
    const sortedLatencies = [...latencies].sort((a, b) => a - b);
    const p95Index = Math.floor(sortedLatencies.length * 0.95);
    const p95Latency = sortedLatencies[p95Index] || 0;

    return {
      successRate: totalRequests > 0 ? successRequests / totalRequests : 1,
      avgLatency,
      p95Latency,
      totalChecks: totalRequests,
      consecutiveFailures: state.consecutiveFailures,
      lastSuccessAt: state.lastSuccessAt,
      lastFailureAt: state.lastFailureAt,
    };
  }

  /**
   * 检查 Provider 是否可路由（未被熔断且未手动禁用）
   */
  isProviderEligible(providerId: string): boolean {
    const state = this.getOrCreateState(providerId);

    // 手动禁用
    if (state.status === ProviderHealthStatus.DISABLED) {
      return false;
    }

    // 熔断器打开
    if (state.circuitState === CircuitBreakerState.OPEN) {
      // 检查是否可以进入半开状态
      const config = this.getCircuitBreakerConfig();
      if (state.circuitOpenedAt && Date.now() - state.circuitOpenedAt >= config.breakDuration) {
        // 可以进入半开状态进行试探
        return true;
      }
      return false;
    }

    return true;
  }

  /**
   * 获取所有可路由的 Provider IDs
   */
  getEligibleProviderIds(): string[] {
    const providers = this.configService.getProviders();
    return providers
      .filter(p => p.enabled !== false && this.isProviderEligible(p.id))
      .map(p => p.id);
  }

  /**
   * 记录成功请求
   */
  recordSuccess(providerId: string, latencyMs: number) {
    const state = this.getOrCreateState(providerId);
    const config = this.getCircuitBreakerConfig();

    // 添加到请求历史
    state.requestHistory.push({
      providerId,
      success: true,
      timestamp: Date.now(),
      latency: latencyMs,
    });

    // 保持滑动窗口大小
    if (state.requestHistory.length > config.windowSize) {
      state.requestHistory = state.requestHistory.slice(-config.windowSize);
    }

    // 更新状态
    state.lastSuccessAt = Date.now();
    state.consecutiveFailures = 0;

    // 熔断器状态转换
    if (state.circuitState === CircuitBreakerState.HALF_OPEN) {
      // 半开状态下连续成功，恢复正常
      state.circuitState = CircuitBreakerState.CLOSED;
      this.logger.log(`Circuit breaker CLOSED for provider: ${providerId} (half-open success)`);
    }

    // 更新健康状态
    this.updateHealthStatus(state);

    // 持久化
    this.persistState(providerId, state);
  }

  /**
   * 记录失败请求
   */
  recordFailure(providerId: string, latencyMs: number = 0) {
    const state = this.getOrCreateState(providerId);
    const config = this.getCircuitBreakerConfig();

    // 添加到请求历史
    state.requestHistory.push({
      providerId,
      success: false,
      timestamp: Date.now(),
      latency: latencyMs,
    });

    // 保持滑动窗口大小
    if (state.requestHistory.length > config.windowSize) {
      state.requestHistory = state.requestHistory.slice(-config.windowSize);
    }

    // 更新状态
    state.lastFailureAt = Date.now();
    state.consecutiveFailures++;

    // 计算滑动窗口内的失败率
    const windowRequests = state.requestHistory.slice(-config.windowSize);
    const windowFailures = windowRequests.filter(r => !r.success).length;
    const failureRate = windowRequests.length >= config.minRequestThreshold
      ? windowFailures / windowRequests.length
      : 0;

    // 熔断器状态转换
    if (state.circuitState === CircuitBreakerState.CLOSED) {
      if (failureRate >= config.failureRateThreshold && windowRequests.length >= config.minRequestThreshold) {
        // 触发熔断
        state.circuitState = CircuitBreakerState.OPEN;
        state.circuitOpenedAt = Date.now();
        this.logger.warn(`Circuit breaker OPEN for provider: ${providerId} (failure rate: ${failureRate.toFixed(2)})`);
      }
    } else if (state.circuitState === CircuitBreakerState.HALF_OPEN) {
      // 半开状态下失败，立即熔断
      if (config.breakOnFailureInHalfOpen) {
        state.circuitState = CircuitBreakerState.OPEN;
        state.circuitOpenedAt = Date.now();
        this.logger.warn(`Circuit breaker OPEN for provider: ${providerId} (half-open failure)`);
      }
    }

    // 更新健康状态
    this.updateHealthStatus(state);

    // 持久化
    this.persistState(providerId, state);
  }

  /**
   * 尝试进入半开状态（探测恢复）
   */
  tryHalfOpen(providerId: string): boolean {
    const state = this.getOrCreateState(providerId);
    const config = this.getCircuitBreakerConfig();

    if (state.circuitState !== CircuitBreakerState.OPEN) {
      return false;
    }

    if (state.circuitOpenedAt && Date.now() - state.circuitOpenedAt >= config.breakDuration) {
      state.circuitState = CircuitBreakerState.HALF_OPEN;
      this.logger.log(`Circuit breaker HALF_OPEN for provider: ${providerId} (recovery probe)`);
      this.persistState(providerId, state);
      return true;
    }

    return false;
  }

  /**
   * 更新 Provider 健康状态
   */
  private updateHealthStatus(state: ProviderRuntimeState) {
    if (state.status === ProviderHealthStatus.DISABLED) {
      return; // 手动禁用状态不变
    }

    if (state.circuitState === CircuitBreakerState.OPEN) {
      state.status = ProviderHealthStatus.CIRCUIT_OPEN;
    } else {
      // 根据最近请求的成功率判断
      const recent = state.requestHistory.slice(-10);
      const failureRate = recent.length > 0
        ? recent.filter(r => !r.success).length / recent.length
        : 0;

      if (failureRate > 0.3) {
        state.status = ProviderHealthStatus.DEGRADED;
      } else {
        state.status = ProviderHealthStatus.HEALTHY;
      }
    }
  }

  /**
   * 手动禁用 Provider
   */
  disableProvider(providerId: string, reason: string) {
    const state = this.getOrCreateState(providerId);
    state.status = ProviderHealthStatus.DISABLED;
    state.disabledReason = reason;
    this.logger.log(`Provider ${providerId} manually disabled: ${reason}`);
    this.persistState(providerId, state);
  }

  /**
   * 手动启用 Provider
   */
  enableProvider(providerId: string) {
    const state = this.getOrCreateState(providerId);
    state.status = ProviderHealthStatus.HEALTHY;
    state.disabledReason = undefined;
    this.logger.log(`Provider ${providerId} manually enabled`);
    this.persistState(providerId, state);
  }

  /**
   * 重置熔断器
   */
  resetCircuitBreaker(providerId: string) {
    const state = this.getOrCreateState(providerId);
    state.circuitState = CircuitBreakerState.CLOSED;
    state.consecutiveFailures = 0;
    state.circuitOpenedAt = undefined;
    state.requestHistory = [];
    this.updateHealthStatus(state);
    this.logger.log(`Circuit breaker reset for provider: ${providerId}`);
    this.persistState(providerId, state);
  }

  /**
   * 健康探测 - 检测 Provider 可用性
   * 使用 POST 请求到对应端点，通过极小 prompt 验证端点可用性
   * - 2xx: 成功
   * - 401/403: 认证错误（Provider 配置问题，不算暂时性故障）
   * - 429: 限流（暂时性，不算故障）
   * - 5xx/超时/网络错误: 失败
   */
  async checkProvider(providerId: string): Promise<HealthCheckResult> {
    const provider = this.configService.getProviders().find(p => p.id === providerId);
    if (!provider) {
      return {
        providerId,
        success: false,
        error: 'Provider not found',
        timestamp: Date.now(),
      };
    }

    const stabilityConfig = this.configService.getStabilityConfig();
    const startTime = Date.now();

    // 根据 Provider 类型选择端点和请求体
    const providerType = provider.type || 'openai';
    const endpointPath = this.getProviderEndpointPath(providerType);
    // 使用 Provider 配置的第一个模型
    const model = provider.models?.[0] || 'gpt-3.5-turbo';
    const requestBody = this.getProbeRequestBody(providerType, model);

    try {
      // 使用 POST 请求探测，端点使用对应类型的路径
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), stabilityConfig.healthCheck.timeout);

      const response = await fetch(`${provider.baseUrl}${endpointPath}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${provider.apiKey}`,
          // Anthropic 需要特殊 headers
          ...(providerType === 'anthropic' ? { 'anthropic-version': '2023-06-01' } : {}),
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });

      clearTimeout(timeout);

      const statusCode = response.status;

      // 判断成功：2xx 表示 Provider 可用
      // 401/403: 认证配置错误（Provider 配置问题）
      // 429: 限流（Provider 压力大，也视为失败）
      const isSuccess = statusCode >= 200 && statusCode < 300;
      const isAuthError = statusCode === 401 || statusCode === 403;
      const isRateLimited = statusCode === 429;

      // 认证错误和限流都视为失败
      const finalSuccess = isSuccess;

      return {
        providerId,
        success: finalSuccess,
        latency: Date.now() - startTime,
        statusCode,
        rateLimited: isRateLimited,
        authError: isAuthError,
        timestamp: Date.now(),
      };
    } catch (error: any) {
      return {
        providerId,
        success: false,
        error: error.name === 'AbortError' ? 'Timeout' : error.message || 'Unknown error',
        latency: Date.now() - startTime,
        timestamp: Date.now(),
      };
    }
  }

  /**
   * 根据 Provider 类型获取端点路径
   * 注意：baseUrl 可能已经包含 /v1 前缀，所以这里不加
   */
  private getProviderEndpointPath(type: string): string {
    switch (type) {
      case 'anthropic':
        return '/messages';
      case 'responses':
        return '/responses';
      default:
        return '/chat/completions';
    }
  }

  /**
   * 根据 Provider 类型获取探测请求体
   * 使用极简提示词，严格限制输出，最小化 token 消耗
   */
  private getProbeRequestBody(type: string, model: string): any {
    // 极简提示词：单个字符，AI 几乎不需要处理
    const prompt = '.';
    // 最小化 max_tokens，确保 AI 输出极少内容
    const maxTokens = 1;

    switch (type) {
      case 'anthropic':
        return {
          model,
          messages: [{ role: 'user', content: prompt }],
          max_tokens: maxTokens,
        };
      case 'responses':
        return {
          model,
          input: prompt,
          max_tokens: maxTokens,
        };
      default:
        return {
          model,
          messages: [{ role: 'user', content: prompt }],
          max_tokens: maxTokens,
          stream: false,
        };
    }
  }

  /**
   * 批量健康检查
   */
  async checkAllProviders(): Promise<Map<string, HealthCheckResult>> {
    const providers = this.configService.getProviders();
    const results = new Map<string, HealthCheckResult>();

    const checkPromises = providers.map(async (provider) => {
      // 尝试从 OPEN 进入 HALF_OPEN 状态（如果有资格恢复）
      this.tryHalfOpen(provider.id);

      const result = await this.checkProvider(provider.id);
      results.set(provider.id, result);

      // 更新运行时状态
      if (result.success) {
        this.recordSuccess(provider.id, result.latency || 0);
      } else {
        this.recordFailure(provider.id, result.latency || 0);
      }

      return result;
    });

    await Promise.all(checkPromises);
    return results;
  }

  /**
   * 获取下一次检查时间
   */
  getNextCheckTime(providerId: string): number {
    const state = this.getOrCreateState(providerId);
    const config = this.getCircuitBreakerConfig();

    if (state.circuitState === CircuitBreakerState.OPEN && state.circuitOpenedAt) {
      return state.circuitOpenedAt + config.breakDuration;
    }

    return Date.now();
  }
}