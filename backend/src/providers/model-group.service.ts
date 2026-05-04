import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { ConfigService, GroupProviderConfig, ProviderConfig } from '../config/config.service';
import { LatencyTrackerService } from '../health/latency-tracker.service';

export interface RouteInfo {
  virtualModel: string;
  groupId: string;
  groupName: string;
  primaryProviders: ProviderRouteInfo[];
  backupProviders: ProviderRouteInfo[];
  totalPrimaryWeight: number;
  totalBackupWeight: number;
}

export interface ProviderRouteInfo {
  id: string;
  groupProviderId: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  weight: number;
  weightPercent: number;
  type: 'primary' | 'backup';
}

@Injectable()
export class ModelGroupService {
  private readonly log = new Logger('ModelGroupService');

  constructor(
    private readonly cfg: ConfigService,
    @Inject(forwardRef(() => LatencyTrackerService))
    private readonly latencyTracker: LatencyTrackerService,
  ) {}

  /**
   * 根据虚拟模型名获取路由信息
   */
  getRouteInfo(virtualModel: string): RouteInfo | null {
    const group = this.cfg.getModelGroupByVirtualModel(virtualModel);
    if (!group) {
      return null;
    }

    const groupProviders = this.cfg.getGroupProvidersWithConfigs(group.id);

    const primaryProviders: ProviderRouteInfo[] = [];
    const backupProviders: ProviderRouteInfo[] = [];

    for (const gp of groupProviders) {
      if (!gp.provider || gp.enabled === false) continue;

      const routeInfo: ProviderRouteInfo = {
        id: gp.providerId,
        groupProviderId: gp.id,
        name: gp.provider.name,
        baseUrl: gp.provider.baseUrl,
        apiKey: gp.provider.apiKey,
        model: gp.provider.models?.[0] || '',
        weight: gp.weight,
        weightPercent: 0, // 待计算
        type: gp.type as 'primary' | 'backup',
      };

      if (gp.type === 'primary') {
        primaryProviders.push(routeInfo);
      } else {
        backupProviders.push(routeInfo);
      }
    }

    // 计算百分比
    const totalPrimary = primaryProviders.reduce((sum, p) => sum + p.weight, 0);
    const totalBackup = backupProviders.reduce((sum, p) => sum + p.weight, 0);

    for (const p of primaryProviders) {
      p.weightPercent = totalPrimary > 0 ? Math.round((p.weight / totalPrimary) * 100) : 0;
    }
    for (const p of backupProviders) {
      p.weightPercent = totalBackup > 0 ? Math.round((p.weight / totalBackup) * 100) : 0;
    }

    return {
      virtualModel,
      groupId: group.id,
      groupName: group.name,
      primaryProviders,
      backupProviders,
      totalPrimaryWeight: totalPrimary,
      totalBackupWeight: totalBackup,
    };
  }

  /**
   * 加权随机选择 Provider
   * 算法：生成权重区间，随机选择
   * 支持延迟感知权重调整
   */
  selectProviderByWeight(providers: ProviderRouteInfo[]): ProviderRouteInfo | null {
    if (providers.length === 0) return null;
    if (providers.length === 1) return providers[0];

    // 计算延迟调整后的权重
    let totalWeight = 0;
    const adjustedProviders = providers.map(p => {
      let adjustedWeight = p.weight;

      // 如果启用了延迟感知，进行权重调整
      if (this.cfg.isStabilityEnabled() && this.latencyTracker) {
        adjustedWeight = this.latencyTracker.calculateLatencyAdjustedWeight(p.weight, p.id);

        // 记录调试日志
        if (adjustedWeight !== p.weight) {
          this.log.debug(`Provider ${p.name} weight adjusted: ${p.weight} -> ${adjustedWeight} (latency-aware)`);
        }
      }

      totalWeight += adjustedWeight;
      return { ...p, adjustedWeight };
    });

    if (totalWeight === 0) {
      // 所有 Provider 都因为延迟过高被降权到 0，选择第一个
      return providers[0];
    }

    const random = Math.random() * totalWeight;
    let cumulative = 0;

    for (const provider of adjustedProviders) {
      cumulative += provider.adjustedWeight;
      if (random <= cumulative) {
        // 返回原始 provider 信息
        return providers.find(p => p.id === provider.id) || provider;
      }
    }

    return providers[providers.length - 1];
  }

  /**
   * 执行路由：根据虚拟模型选择 Provider
   * 优先 primary，按权重分配；失败后切换 backup
   */
  route(virtualModel: string): {
    provider: ProviderRouteInfo | null;
    isBackup: boolean;
    error?: string;
  } {
    const routeInfo = this.getRouteInfo(virtualModel);
    if (!routeInfo) {
      return { provider: null, isBackup: false, error: `No group found for model: ${virtualModel}` };
    }

    // 优先尝试 primary providers
    if (routeInfo.primaryProviders.length > 0) {
      const selected = this.selectProviderByWeight(routeInfo.primaryProviders);
      if (selected) {
        return { provider: selected, isBackup: false };
      }
    }

    // 如果没有 primary 或失败了，尝试 backup
    if (routeInfo.backupProviders.length > 0) {
      const selected = this.selectProviderByWeight(routeInfo.backupProviders);
      if (selected) {
        return { provider: selected, isBackup: true };
      }
    }

    return { provider: null, isBackup: false, error: 'No available providers in group' };
  }
}