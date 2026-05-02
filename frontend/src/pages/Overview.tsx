import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { api, ModelGroupDetail, Provider, GroupProvider, getBaseUrl } from '../api';

// 节点类型
interface TopologyNode {
  id: string;
  type: 'gateway' | 'model-group' | 'provider';
  label: string;
  subLabel?: string;
  status: 'active' | 'inactive';
  x?: number;
  y?: number;
  provider?: Provider;
  groupProvider?: GroupProvider;
}

interface TopologyEdge {
  from: string;
  to: string;
}

// ──────────────── 拓扑图节点组件 ────────────────
function TopologyNodeComponent({
  node,
  isSelected,
  onClick,
}: {
  node: TopologyNode;
  isSelected: boolean;
  onClick: (e: React.MouseEvent) => void;
}) {
  const [isHovered, setIsHovered] = useState(false);

  const getNodeStyle = () => {
    const baseStyle = 'relative flex flex-col items-center justify-center p-4 rounded-2xl transition-all duration-300 cursor-pointer';
    const sizeStyle = node.type === 'gateway' ? 'w-36 h-32' : 'w-44 h-28';
    const hoverScale = isHovered ? 'scale-105' : '';
    const selectedRing = isSelected ? 'ring-2 ring-white/40 shadow-xl shadow-black/20' : 'shadow-lg shadow-black/10';
    const hoverShadow = isHovered && !isSelected ? 'shadow-xl shadow-black/15' : '';

    return `${baseStyle} ${sizeStyle} ${hoverScale} ${selectedRing} ${hoverShadow}`;
  };

  const getNodeBg = () => {
    if (node.type === 'gateway') {
      return 'overview-node-active';
    }
    if (node.type === 'model-group') {
      return node.status === 'active' ? 'overview-node-active' : 'overview-node-inactive';
    }
    return node.status === 'active' ? 'overview-node-active' : 'overview-node-inactive';
  };

  return (
    <div
      className={`${getNodeStyle()} ${getNodeBg()}`}
      onClick={(e) => { e.stopPropagation(); onClick(e); }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* 状态指示点 */}
      {node.status === 'active' && (
        <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-emerald-500 animate-pulse status-indicator shadow-lg shadow-emerald-500/50" />
      )}

      {/* 图标容器 */}
      <div className="w-12 h-12 rounded-xl bg-neutral-700/50 border border-neutral-600/30 flex items-center justify-center mb-3">
        {node.type === 'gateway' && (
          <svg className="w-6 h-6 overview-node-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2m-2-4h.01M17 16h.01" />
          </svg>
        )}
        {node.type === 'model-group' && (
          <svg className="w-5 h-5 overview-node-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
        )}
        {node.type === 'provider' && (
          <svg className="w-5 h-5 overview-node-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2" />
          </svg>
        )}
      </div>

      {/* 标签 */}
      <div className="text-center">
        <div className="text-sm font-medium overview-node-label truncate max-w-full">{node.label}</div>
        {node.subLabel && (
          <div className="text-xs overview-node-sublabel mt-1 font-mono truncate max-w-full px-2">{node.subLabel}</div>
        )}
      </div>

      {/* 类型标识 */}
      <div className="absolute -bottom-5 text-[10px] overview-node-sublabel tracking-wider font-medium">
        {node.type === 'gateway' ? '网关' : node.type === 'model-group' ? '模型组' : '提供商'}
      </div>
    </div>
  );
}

// ──────────────── 连接线组件 (贝塞尔曲线 + 流动虚线) ────────────────
function ConnectionLine({
  fromX,
  fromY,
  toX,
  toY,
  fromNodeWidth,
  toNodeHeight,
  level,
  isGatewayToGroup,
}: {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  fromNodeWidth: number;
  toNodeHeight: number;
  level: 'gateway' | 'group';
  isGatewayToGroup: boolean;
}) {
  const isLight = document.documentElement.classList.contains('light');
  const lineColor = isGatewayToGroup
    ? { stroke: isLight ? 'rgba(0, 0, 0, 0.35)' : 'rgba(255, 255, 255, 0.5)', glow: isLight ? 'rgba(0, 0, 0, 0.1)' : 'rgba(255, 255, 255, 0.15)' }
    : { stroke: isLight ? 'rgba(0, 0, 0, 0.25)' : 'rgba(100, 116, 139, 0.5)', glow: isLight ? 'rgba(0, 0, 0, 0.06)' : 'rgba(100, 116, 139, 0.15)' };

  // 计算节点偏移量（从中心到边缘的距离）
  const gatewayOffset = 40; // 网关节点半高
  const groupOffset = 35;  // 模型组节点半高

  // 裁剪后的起点和终点（只在节点下方/上方裁剪）
  const clipStartY = fromY + gatewayOffset;
  const clipEndY = toY - (level === 'group' ? groupOffset : gatewayOffset);

  // 贝塞尔曲线路径
  const clipPath = `M ${fromX} ${clipStartY}
                C ${fromX} ${clipStartY + Math.abs(clipEndY - clipStartY) * 0.4},
                  ${toX} ${clipEndY - Math.abs(clipEndY - clipStartY) * 0.4},
                  ${toX} ${clipEndY}`;

  return (
    <g>
      {/* 外发光效果 */}
      <path
        d={clipPath}
        fill="none"
        stroke={lineColor.glow}
        strokeWidth="6"
        strokeLinecap="round"
        opacity="0.4"
        className="connection-glow"
      />
      {/* 流动虚线 */}
      <path
        d={clipPath}
        fill="none"
        stroke={lineColor.stroke}
        strokeWidth="1"
        strokeLinecap="round"
        strokeDasharray="4 8"
        opacity="0.6"
        className="connection-stroke"
      >
        <animate
          attributeName="stroke-dashoffset"
          from="0"
          to="-24"
          dur="2s"
          repeatCount="indefinite"
        />
      </path>
    </g>
  );
}

// ──────────────── 节点信息侧边栏 ────────────────
function NodeInfoPanel({
  node,
  onClose,
}: {
  node: TopologyNode | null;
  onClose: () => void;
}) {
  if (!node) return null;

  // 计算提供商数量（通过查找所有指向该模型组的边）
  const getProviderCount = () => {
    // 这是一个简化实现，实际应该通过 edges 计算
    return node.provider?.models?.length || 0;
  };

  const getTypeName = () => {
    if (node.type === 'gateway') return '网关';
    if (node.type === 'model-group') return '模型组';
    return '提供商';
  };

  return (
    <div
      className="fixed inset-y-0 right-0 w-80 node-info-panel shadow-2xl z-50 animate-slide-in"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-5 border-b border-neutral-700/50 bg-neutral-900">
        <div className="flex items-center gap-3">
          <span className={`w-2.5 h-2.5 rounded-full ${node.status === 'active' ? 'bg-emerald-500' : 'bg-neutral-500'}`} />
          <div>
            <h3 className="font-semibold text-base text-neutral-100">{node.label}</h3>
            <span className="text-xs text-neutral-500 mt-0.5">{getTypeName()}</span>
          </div>
        </div>
        <button
          className="p-2 rounded-lg hover:bg-neutral-800 transition-colors"
          onClick={onClose}
        >
          <svg className="w-5 h-5 text-neutral-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Content */}
      <div className="p-6 space-y-5 overflow-y-auto h-[calc(100vh-80px)] bg-neutral-900">
        {/* 状态 */}
        <div className="space-y-3">
          <h4 className="text-xs font-medium text-neutral-500 uppercase tracking-wider">状态</h4>
          <div className="flex items-center gap-3 p-3 rounded-xl bg-neutral-800/50 border border-neutral-700/50">
            <span className={`w-2.5 h-2.5 rounded-full ${node.status === 'active' ? 'bg-emerald-500 animate-pulse' : 'bg-neutral-500'}`} />
            <span className={node.status === 'active' ? 'text-emerald-400' : 'text-neutral-500'}>
              {node.status === 'active' ? '运行中' : '未配置'}
            </span>
          </div>
        </div>

        {/* 网关信息 */}
        {node.type === 'gateway' && (
          <div className="space-y-3">
            <h4 className="text-xs font-medium text-neutral-500 uppercase tracking-wider">配置</h4>
            <div className="space-y-2 bg-neutral-800/50 rounded-xl p-3 border border-neutral-700/50">
              <div className="flex justify-between py-2 border-b border-neutral-700/50">
                <span className="text-neutral-500">地址</span>
                <span className="font-mono text-sm text-neutral-300">{node.subLabel}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-neutral-500">角色</span>
                <span className="text-neutral-300 opacity-80">统一入口</span>
              </div>
            </div>
          </div>
        )}

        {/* 模型组信息 */}
        {node.type === 'model-group' && (
          <div className="space-y-3">
            <h4 className="text-xs font-medium text-neutral-500 uppercase tracking-wider">配置</h4>
            <div className="space-y-2 bg-neutral-800/50 rounded-xl p-3 border border-neutral-700/50">
              <div className="flex justify-between py-2 border-b border-neutral-700/50">
                <span className="text-neutral-500">虚拟模型</span>
                <span className="font-mono text-sm text-neutral-300">{node.subLabel}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-neutral-500">提供商数量</span>
                <span className="text-neutral-300">-</span>
              </div>
            </div>
          </div>
        )}

        {/* 提供商信息 */}
        {node.type === 'provider' && node.provider && (
          <div className="space-y-3">
            <h4 className="text-xs font-medium text-neutral-500 uppercase tracking-wider">配置</h4>
            <div className="space-y-2 bg-neutral-800/50 rounded-xl p-3 border border-neutral-700/50">
              <div className="flex justify-between py-2 border-b border-neutral-700/50">
                <span className="text-neutral-500">Base URL</span>
                <span className="font-mono text-xs text-neutral-300 opacity-80 max-w-[180px] truncate">{node.provider.baseUrl}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-neutral-700/50">
                <span className="text-neutral-500">模型</span>
                <span className="font-mono text-xs text-neutral-300 opacity-80">{node.provider.models?.[0] || '未配置'}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-neutral-700/50">
                <span className="text-neutral-500">协议</span>
                <span className="text-neutral-300 capitalize">{node.provider.type || 'openai'}</span>
              </div>
              {node.groupProvider && (
                <div className="flex justify-between py-2 border-b border-neutral-700/50">
                  <span className="text-neutral-500">角色</span>
                  <span className={node.groupProvider.type === 'primary' ? 'text-neutral-300' : 'text-neutral-500'}>
                    {node.groupProvider.type === 'primary' ? '主力' : '备用'}
                  </span>
                </div>
              )}
              {node.groupProvider && (
                <div className="flex justify-between py-2">
                  <span className="text-neutral-500">权重</span>
                  <span className="text-neutral-300">{node.groupProvider.weight}%</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 提示 */}
        <div className="mt-6 pt-4 border-t border-neutral-700/50">
          <p className="text-xs text-neutral-600 leading-relaxed">
            仅展示使用，点击左侧导航栏进行配置管理
          </p>
        </div>
      </div>
    </div>
  );
}

// ──────────────── 主组件 ────────────────
export default function OverviewPage() {
  const { t } = useTranslation();
  const [modelGroups, setModelGroups] = useState<ModelGroupDetail[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [selectedNode, setSelectedNode] = useState<TopologyNode | null>(null);
  const [loading, setLoading] = useState(true);
  const [nodePositions, setNodePositions] = useState<Map<string, { x: number; y: number }>>(new Map());
  const containerRef = useRef<HTMLDivElement>(null);

  // 加载数据
  useEffect(() => {
    const loadData = async () => {
      try {
        const [groups, provs] = await Promise.all([
          api.listModelGroups().then(async (g) => {
            const details = await Promise.all(g.map((group) => api.getModelGroup(group.id)));
            return details;
          }),
          api.listProviders(),
        ]);
        setModelGroups(groups);
        setProviders(provs);
      } catch (e) {
        console.error('Failed to load data:', e);
      }
      setLoading(false);
    };
    loadData();
  }, []);

  // 生成拓扑数据
  const buildTopology = useCallback((): { nodes: TopologyNode[]; edges: TopologyEdge[] } => {
    const nodes: TopologyNode[] = [];
    const edges: TopologyEdge[] = [];

    // 网关节点
    const gatewayNode: TopologyNode = {
      id: 'gateway',
      type: 'gateway',
      label: 'OrchApi',
      subLabel: getBaseUrl(),
      status: 'active',
    };
    nodes.push(gatewayNode);

    // 模型组节点
    modelGroups.forEach((group) => {
      const groupNode: TopologyNode = {
        id: `group-${group.id}`,
        type: 'model-group',
        label: group.name,
        subLabel: group.virtualModel,
        status: group.providers.length > 0 ? 'active' : 'inactive',
      };
      nodes.push(groupNode);

      edges.push({ from: 'gateway', to: groupNode.id });

      // 提供商节点
      group.providers.forEach((gp) => {
        const providerInfo = providers.find((p) => p.id === gp.providerId);
        if (!providerInfo) return;

        const providerNode: TopologyNode = {
          id: `provider-${gp.id}`,
          type: 'provider',
          label: providerInfo.name,
          subLabel: providerInfo.models?.[0],
          status: providerInfo.enabled ? 'active' : 'inactive',
          provider: providerInfo,
          groupProvider: gp,
        };
        nodes.push(providerNode);

        edges.push({ from: groupNode.id, to: providerNode.id });
      });
    });

    return { nodes, edges };
  }, [modelGroups, providers]);

  // 计算节点位置 - 优化布局
  const calculatePositions = useCallback((): Map<string, { x: number; y: number }> => {
    const positions = new Map<string, { x: number; y: number }>();
    if (!containerRef.current) return positions;

    const containerWidth = containerRef.current.offsetWidth;
    const containerHeight = containerRef.current.offsetHeight;

    // 垂直间距
    const layer1Y = containerHeight * 0.22;  // 网关层
    const layer2Y = containerHeight * 0.50;  // 模型组层
    const layer3Y = containerHeight * 0.78;  // 提供商层

    // 网关位置 (顶部居中)
    positions.set('gateway', {
      x: containerWidth / 2,
      y: layer1Y,
    });

    // 模型组位置 (中间层，水平均匀分布)
    const groupNodes = modelGroups.slice(0, 4);
    const groupSpacing = containerWidth / (groupNodes.length + 1);
    groupNodes.forEach((group, index) => {
      const groupX = groupSpacing * (index + 1);

      positions.set(`group-${group.id}`, {
        x: groupX,
        y: layer2Y,
      });

      // 提供商位置 (底部层)
      const gps = group.providers.slice(0, 4);
      if (gps.length === 1) {
        positions.set(`provider-${gps[0].id}`, {
          x: groupX,
          y: layer3Y,
        });
      } else {
        const providerSpacing = 100;
        const providerStartX = groupX - ((gps.length - 1) * providerSpacing) / 2;
        gps.forEach((gp, gpIndex) => {
          positions.set(`provider-${gp.id}`, {
            x: providerStartX + gpIndex * providerSpacing,
            y: layer3Y,
          });
        });
      }
    });

    return positions;
  }, [modelGroups]);

  // 更新节点位置（当数据或容器尺寸变化时）
  useEffect(() => {
    // 延迟执行，确保容器已渲染
    const timer = setTimeout(() => {
      if (!containerRef.current) return;
      const positions = calculatePositions();
      setNodePositions(positions);
    }, 0);
    return () => clearTimeout(timer);
  }, [modelGroups, calculatePositions]);

  // 监听容器尺寸变化
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const resizeObserver = new ResizeObserver(() => {
      const positions = calculatePositions();
      setNodePositions(positions);
    });

    resizeObserver.observe(container);
    return () => resizeObserver.disconnect();
  }, [calculatePositions]);

  const { nodes, edges } = buildTopology();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="w-10 h-10 mx-auto mb-4 border-2 border-neutral-500 border-t-neutral-700 rounded-full animate-spin" />
          <p className="text-muted">正在加载拓扑数据...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* 标题 */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-text flex items-center gap-3">
            {t('nav.overview')}
            <span className="text-sm font-normal text-muted">({modelGroups.length} {t('overview.groups')})</span>
          </h2>
          <p className="text-sm text-muted mt-1">{t('overview.subtitle')}</p>
        </div>

        {/* 图例 */}
        <div className="flex items-center gap-6 text-xs">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span className="text-muted">{t('overview.legend.active')}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-6 h-0.5 rounded-full connection-line-color" />
            <span className="text-muted">{t('overview.legend.connection')}</span>
          </div>
        </div>
      </div>

      {/* 拓扑图容器 */}
      <div
        ref={containerRef}
        className="flex-1 relative rounded-2xl overview-container overflow-hidden"
        onClick={() => setSelectedNode(null)}
      >
        {/* 背景网格 */}
        <div
          className="absolute inset-0 overview-grid"
          style={{
            backgroundImage: `
              linear-gradient(rgba(255, 255, 255, 0.05) 1px, transparent 1px),
              linear-gradient(90deg, rgba(255, 255, 255, 0.05) 1px, transparent 1px)
            `,
            backgroundSize: '40px 40px'
          }}
        />

        {/* SVG 层 - 连接线和粒子 */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none">
          {/* 连接线 */}
          {edges.map((edge, index) => {
            const fromPos = nodePositions.get(edge.from);
            const toPos = nodePositions.get(edge.to);
            if (!fromPos || !toPos) return null;

            const fromNode = nodes.find(n => n.id === edge.from);
            const level = fromNode?.type === 'gateway' ? 'gateway' : 'group';

            return (
              <ConnectionLine
                key={`${edge.from}-${edge.to}`}
                fromX={fromPos.x}
                fromY={fromPos.y}
                toX={toPos.x}
                toY={toPos.y}
                fromNodeWidth={fromNode?.type === 'gateway' ? 112 : 140}
                toNodeHeight={fromNode?.type === 'provider' ? 96 : 112}
                level={level}
                isGatewayToGroup={fromNode?.type === 'gateway'}
              />
            );
          })}
        </svg>

        {/* 节点层 */}
        {nodes.map((node) => {
          const pos = nodePositions.get(node.id);
          if (!pos) return null;

          return (
            <div
              key={node.id}
              className="absolute z-10"
              style={{
                left: pos.x,
                top: pos.y,
                transform: 'translate(-50%, -50%)',
              }}
            >
              <TopologyNodeComponent
                node={node}
                isSelected={selectedNode?.id === node.id}
                onClick={() => setSelectedNode(node)}
              />
            </div>
          );
        })}

        {/* 空状态 */}
        {nodes.length === 1 && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center">
              <div className="w-20 h-20 mx-auto mb-6 rounded-3xl overview-empty-icon flex items-center justify-center">
                <svg className="w-10 h-10 text-current opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              <p className="text-sm overview-empty-text mb-1">{t('overview.emptyTitle')}</p>
              <p className="text-xs overview-empty-text opacity-60">{t('overview.emptyHint')}</p>
            </div>
          </div>
        )}
      </div>

      {/* 节点信息面板 */}
      <NodeInfoPanel node={selectedNode} onClose={() => setSelectedNode(null)} />
    </div>
  );
}
