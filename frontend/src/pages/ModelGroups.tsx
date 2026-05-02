import React, { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { api, ModelGroup, ModelGroupDetail, GroupProvider, Provider } from '../api';
import { WeightBar } from './components/WeightBar';

// ──────────────── Empty State ────────────────
function EmptyState({ onAdd }: { onAdd: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="card p-12 text-center">
      <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-neutral-800 flex items-center justify-center">
        <svg className="w-8 h-8 text-neutral-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
        </svg>
      </div>
      <p className="text-neutral-400 mb-4">{t('modelGroup.empty')}</p>
      <button className="btn-primary" onClick={onAdd}>
        + {t('modelGroup.add')}
      </button>
    </div>
  );
}

// ──────────────── Model Group Card ────────────────
function GroupCard({
  group,
  onEdit,
  onDelete,
}: {
  group: ModelGroupDetail;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  const [copied, setCopied] = React.useState(false);

  const primaryProviders = group.providers.filter(p => p.type === 'primary');
  const backupProviders = group.providers.filter(p => p.type === 'backup');

  const totalPrimaryWeight = primaryProviders.reduce((sum, p) => sum + p.weight, 0);
  const totalBackupWeight = backupProviders.reduce((sum, p) => sum + p.weight, 0);

  const handleCopy = () => {
    navigator.clipboard.writeText(group.virtualModel);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="card overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-neutral-800 flex items-center justify-between">
        <div className="flex-1 min-w-0 flex items-center gap-3">
          <h3 className="font-semibold text-base text-neutral-100 truncate">{group.name}</h3>
          <span className="badge bg-neutral-800 text-neutral-300 border-neutral-700 flex items-center gap-1.5 shrink-0">
            <span className="font-mono">{group.virtualModel}</span>
            <button
              onClick={handleCopy}
              className="ml-0.5 p-0.5 hover:bg-neutral-700 rounded transition-colors"
              title="Copy model name"
            >
              {copied ? (
                <svg className="w-3.5 h-3.5 text-neutral-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
              )}
            </button>
          </span>
          <span className="text-xs text-neutral-500 shrink-0">
            {group.providers.length} {t('modelGroup.providers')}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button className="btn-ghost text-sm" onClick={onEdit}>
            {t('provider.edit')}
          </button>
          <button className="btn-danger text-sm" onClick={onDelete}>
            {t('provider.delete')}
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="p-5 space-y-5">
        {/* Primary Providers */}
        {primaryProviders.length > 0 ? (
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-muted uppercase tracking-wider">
                {t('modelGroup.primary')}
              </span>
              <span className="text-xs text-muted">
                {totalPrimaryWeight} {t('modelGroup.totalWeight')}
              </span>
            </div>
            <WeightBar providers={primaryProviders} type="primary" />
            <div className="mt-2 space-y-1.5">
              {primaryProviders.map(p => (
                <ProviderRow key={p.id} provider={p} />
              ))}
            </div>
          </div>
        ) : (
          <div className="text-xs text-muted italic">{t('modelGroup.noPrimary')}</div>
        )}

        {/* Backup Providers */}
        {backupProviders.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-muted uppercase tracking-wider">
                {t('modelGroup.backup')}
              </span>
              <span className="text-xs text-muted">
                {totalBackupWeight} {t('modelGroup.totalWeight')}
              </span>
            </div>
            <WeightBar providers={backupProviders} type="backup" />
            <div className="mt-2 space-y-1.5">
              {backupProviders.map(p => (
                <ProviderRow key={p.id} provider={p} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ──────────────── Provider Row ────────────────
function ProviderRow({ provider }: { provider: GroupProvider }) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium text-neutral-200 truncate">{provider.provider?.name || 'Unknown'}</span>
          <span className="text-xs text-neutral-500 font-mono truncate">
            {provider.provider?.models?.[0] || 'No model'}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-xs text-neutral-500">
          {provider.weight}%
        </span>
        <div className={`w-2 h-2 rounded-full ${provider.type === 'primary' ? 'bg-neutral-400' : 'bg-neutral-600'}`} />
      </div>
    </div>
  );
}

// ──────────────── Add/Edit Modal ────────────────
function GroupModal({
  group,
  onSave,
  onClose,
}: {
  group?: ModelGroupDetail;
  onSave: (data: Partial<ModelGroup>) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(group?.name || '');
  const [virtualModel, setVirtualModel] = useState(group?.virtualModel || '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({ name, virtualModel, description: group?.description });
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="card w-full max-w-md p-6 space-y-4" onClick={e => e.stopPropagation()}>
        <div className="text-lg font-semibold text-neutral-100">
          {group ? t('modelGroup.edit') : t('modelGroup.add')}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <div className="label">{t('modelGroup.name')}</div>
            <input
              className="input"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder={t('modelGroup.namePlaceholder')}
              required
            />
          </div>

          <div className="space-y-1.5">
            <div className="label">{t('modelGroup.virtualModel')}</div>
            <input
              className="input font-mono"
              value={virtualModel}
              onChange={e => setVirtualModel(e.target.value.toLowerCase().replace(/\s+/g, '-'))}
              placeholder="coder, assistant, ..."
              required
            />
            <p className="text-xs text-muted">{t('modelGroup.virtualModelHint')}</p>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-ghost" onClick={onClose}>
              {t('provider.cancel')}
            </button>
            <button type="submit" className="btn-primary">
              {t('provider.save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ──────────────── Provider Edit Modal ────────────────
function ProviderEditModal({
  group,
  providers,
  groupProviders,
  onSave,
  onClose,
  onDelete,
}: {
  group: ModelGroupDetail;
  providers: Provider[];
  groupProviders: GroupProvider[];
  onSave: (data: GroupProvider[]) => void;
  onClose: () => void;
  onDelete: (id: string) => void;
}) {
  const { t } = useTranslation();
  const [localProviders, setLocalProviders] = useState<GroupProvider[]>(groupProviders);
  const [showAdd, setShowAdd] = useState<'primary' | 'backup' | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // 可用的 providers（未添加到当前组的）
  const availableProviders = providers.filter(
    p => !localProviders.some(lp => lp.providerId === p.id)
  );

  // 过滤后的 providers
  const filteredProviders = availableProviders.filter(p =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.models?.some(m => m.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  // 添加新的 provider
  const handleAdd = (providerId: string) => {
    if (!showAdd) return;
    const newProvider: GroupProvider = {
      id: 'new_' + Date.now(),
      groupId: group.id,
      providerId,
      type: showAdd,
      weight: 50,
      enabled: true,
    };
    setLocalProviders([...localProviders, newProvider]);
    setShowAdd(null);
    setSearchTerm('');
  };

  // 更新权重
  const updateWeight = (id: string, weight: number) => {
    setLocalProviders(localProviders.map(p =>
      p.id === id ? { ...p, weight: Math.max(0, Math.min(100, weight)) } : p
    ));
  };

  // 删除 provider
  const handleDelete = (id: string) => {
    setLocalProviders(localProviders.filter(p => p.id !== id));
    if (!id.startsWith('new_')) {
      onDelete(id);
    }
  };

  // 归一化权重
  const normalizeWeights = (type: 'primary' | 'backup') => {
    const sameType = localProviders.filter(p => p.type === type);
    const total = sameType.reduce((sum, p) => sum + p.weight, 0);
    if (total === 0) return;

    // 计算每个 provider 应该分到的权重
    const normalized = sameType.map(p => ({
      ...p,
      weight: Math.round((p.weight / total) * 100),
    }));

    // 处理精度误差，确保总和为 100
    const normalizedSum = normalized.reduce((sum, p) => sum + p.weight, 0);
    if (normalizedSum !== 100 && normalized.length > 0) {
      normalized[0].weight += (100 - normalizedSum);
    }

    setLocalProviders(prev =>
      prev.map(p => {
        const norm = normalized.find(n => n.id === p.id);
        return norm ? { ...p, weight: Math.max(0, norm.weight) } : p;
      })
    );
  };

  const handleSave = () => {
    onSave(localProviders);
    onClose();
  };

  const primaryProviders = localProviders.filter(p => p.type === 'primary');
  const backupProviders = localProviders.filter(p => p.type === 'backup');

  const totalPrimary = primaryProviders.reduce((sum, p) => sum + p.weight, 0);
  const totalBackup = backupProviders.reduce((sum, p) => sum + p.weight, 0);

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="card w-full max-w-2xl p-6 space-y-4 max-h-[85vh] overflow-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <div>
            <div className="text-lg font-semibold text-neutral-100">{t('modelGroup.manageProviders')}</div>
            <div className="text-sm text-neutral-400 mt-0.5">{group.name} · {group.virtualModel}</div>
          </div>
          <button className="btn-ghost" onClick={onClose}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Primary Providers Section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-neutral-400" />
              <span className="text-sm font-medium text-neutral-200">{t('modelGroup.primary')}</span>
              <span className="text-xs text-neutral-400 px-1.5 py-0.5 rounded bg-neutral-800">
                {totalPrimary}%
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                className="btn-ghost text-xs"
                onClick={() => setShowAdd('primary')}
                disabled={providers.length === 0}
              >
                + {t('modelGroup.addProvider')}
              </button>
              <button className="btn-ghost text-xs" onClick={() => normalizeWeights('primary')}>
                {t('modelGroup.normalize')}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {primaryProviders.map(p => (
              <ProviderEditRow
                key={p.id}
                provider={p}
                providers={providers}
                onUpdateWeight={updateWeight}
                onDelete={handleDelete}
              />
            ))}
            {primaryProviders.length === 0 && (
              <div className="text-sm text-muted italic py-2">{t('modelGroup.noPrimary')}</div>
            )}
            {/* Inline Add Provider Dropdown for Primary */}
            {showAdd === 'primary' && (
              <ProviderSelectPanel
                providers={filteredProviders}
                allCount={availableProviders.length}
                searchTerm={searchTerm}
                onSearchChange={setSearchTerm}
                onSelect={handleAdd}
                onClose={() => { setShowAdd(null); setSearchTerm(''); }}
              />
            )}
          </div>
        </div>

        {/* Backup Providers Section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-neutral-600" />
              <span className="text-sm font-medium text-neutral-200">{t('modelGroup.backup')}</span>
              <span className="text-xs text-neutral-400 px-1.5 py-0.5 rounded bg-neutral-800">
                {totalBackup}%
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                className="btn-ghost text-xs"
                onClick={() => setShowAdd('backup')}
                disabled={providers.length === 0}
              >
                + {t('modelGroup.addProvider')}
              </button>
              <button className="btn-ghost text-xs" onClick={() => normalizeWeights('backup')}>
                {t('modelGroup.normalize')}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {backupProviders.map(p => (
              <ProviderEditRow
                key={p.id}
                provider={p}
                providers={providers}
                onUpdateWeight={updateWeight}
                onDelete={handleDelete}
              />
            ))}
            {backupProviders.length === 0 && (
              <div className="text-sm text-muted italic py-2">{t('modelGroup.noBackup')}</div>
            )}
            {/* Inline Add Provider Dropdown for Backup */}
            {showAdd === 'backup' && (
              <ProviderSelectPanel
                providers={filteredProviders}
                allCount={availableProviders.length}
                searchTerm={searchTerm}
                onSearchChange={setSearchTerm}
                onSelect={handleAdd}
                onClose={() => { setShowAdd(null); setSearchTerm(''); }}
              />
            )}
          </div>
        </div>

        {/* Help Tips */}
        <div className="px-4 py-3 bg-neutral-800/50 rounded-xl space-y-2 border border-neutral-700">
          <div className="text-xs font-medium text-neutral-400 uppercase tracking-wider mb-2">说明</div>
          <div className="flex items-start gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 mt-0.5 flex-shrink-0" />
            <div className="text-xs text-neutral-400">
              <span className="text-neutral-200 font-medium">主力模型</span>：按权重分配请求，优先调用
            </div>
          </div>
          <div className="flex items-start gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 mt-0.5 flex-shrink-0" />
            <div className="text-xs text-neutral-400">
              <span className="text-neutral-200 font-medium">备用模型</span>：主力不可用时自动切换
            </div>
          </div>
          <div className="flex items-start gap-2">
            <svg className="w-4 h-4 text-neutral-500 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div className="text-xs text-neutral-400">
              <span className="text-neutral-200 font-medium">权重</span>：决定请���分配比例，拖动滑块调整，点击「归一化」自动分配为 100%
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-2 border-t border-border/50">
          <button className="btn-ghost" onClick={onClose}>
            {t('provider.cancel')}
          </button>
          <button className="btn-primary" onClick={handleSave}>
            {t('provider.save')}
          </button>
        </div>
      </div>
    </div>
  );
}

// ──────────────── Provider Select Panel (可复用组件) ────────────────
function ProviderSelectPanel({
  providers,
  allCount,
  searchTerm,
  onSearchChange,
  onSelect,
  onClose,
}: {
  providers: Provider[];
  allCount: number;
  searchTerm: string;
  onSearchChange: (term: string) => void;
  onSelect: (providerId: string) => void;
  onClose: () => void;
}) {
  return (
    <div className="border border-neutral-700 rounded-xl bg-neutral-900 overflow-hidden">
      {/* Header with Search */}
      <div className="px-3 py-2 border-b border-neutral-700 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs text-neutral-400">
            可添加的提供商 ({allCount})
          </span>
          {searchTerm && (
            <span className="text-xs text-neutral-400">
              匹配: {providers.length}
            </span>
          )}
        </div>
        {/* Search Input */}
        <div className="relative">
          <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-neutral-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            value={searchTerm}
            onChange={e => onSearchChange(e.target.value)}
            placeholder="搜索名称或模型..."
            className="input w-full pl-8 text-xs py-1.5"
          />
        </div>
      </div>

      {/* Provider List */}
      <div className="max-h-60 overflow-y-auto">
        {providers.length > 0 ? (
          providers.map(p => (
            <button
              key={p.id}
              className="w-full text-left px-3 py-2.5 hover:bg-neutral-800 transition flex items-center justify-between border-b border-neutral-800 last:border-b-0"
              onClick={() => onSelect(p.id)}
            >
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-neutral-200 truncate">{p.name}</div>
                <div className="text-xs text-neutral-500 font-mono truncate">
                  {p.models?.join(', ') || 'No models'}
                </div>
              </div>
              <svg className="w-4 h-4 text-neutral-500 ml-2 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </button>
          ))
        ) : (
          <div className="text-sm text-neutral-500 py-4 px-3 text-center">
            {searchTerm ? '未找到匹配的提供商' : '没有可添加的提供商'}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-3 py-2 border-t border-neutral-700">
        <button className="btn-ghost text-xs w-full" onClick={onClose}>
          取消
        </button>
      </div>
    </div>
  );
}

// ──────────────── Provider Edit Row ────────────────
function ProviderEditRow({
  provider,
  providers,
  onUpdateWeight,
  onDelete,
}: {
  provider: GroupProvider;
  providers: Provider[];
  onUpdateWeight: (id: string, weight: number) => void;
  onDelete: (id: string) => void;
}) {
  const providerInfo = providers.find(p => p.id === provider.providerId);
  const isPrimary = provider.type === 'primary';
  const sliderColor = isPrimary ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.4)';

  return (
    <div className="flex items-center gap-3 p-3 rounded-xl bg-neutral-800/60 border border-neutral-700">
      <div className="flex-1 min-w-0">
        <div className="font-medium text-sm text-neutral-200 truncate">
          {providerInfo?.name || 'Unknown Provider'}
        </div>
        <div className="text-xs text-neutral-500 font-mono truncate">
          {providerInfo?.models?.[0] || 'No model'}
        </div>
      </div>

      <div className="flex items-center gap-2">
        {/* Weight Slider with visible progress - wider */}
        <div className="relative w-36 h-6 flex items-center">
          <div
            className="absolute h-1.5 rounded-full top-1/2 -translate-y-1/2 left-0 right-0"
            style={{ backgroundColor: 'rgba(255,255,255,0.1)' }}
          />
          <div
            className="absolute h-1.5 rounded-full top-1/2 -translate-y-1/2 left-0"
            style={{
              width: `${provider.weight}%`,
              backgroundColor: sliderColor,
            }}
          />
          <input
            type="range"
            min="0"
            max="100"
            value={provider.weight}
            onChange={e => onUpdateWeight(provider.id, Number(e.target.value))}
            className="absolute w-full h-6 appearance-none bg-transparent cursor-pointer z-10
              [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4
              [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-md
              [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:transition-transform
              [&::-webkit-slider-thumb]:hover:scale-110"
          />
        </div>
        <input
          type="number"
          min="0"
          max="100"
          value={provider.weight}
          onChange={e => onUpdateWeight(provider.id, Number(e.target.value))}
          className="input w-12 text-center text-sm py-1"
        />
        <span className="text-xs text-muted w-6">%</span>
      </div>

      <button
        className="btn-danger text-xs px-2 py-1"
        onClick={() => onDelete(provider.id)}
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      </button>
    </div>
  );
}

// ──────────────── Main Page ────────────────
export default function ModelGroupsPage() {
  const { t } = useTranslation();
  const [groups, setGroups] = useState<ModelGroup[]>([]);
  const [groupDetails, setGroupDetails] = useState<Map<string, ModelGroupDetail>>(new Map());
  const [providers, setProviders] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal states
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [editingGroup, setEditingGroup] = useState<ModelGroupDetail | undefined>();
  const [showProviderModal, setShowProviderModal] = useState(false);
  const [editingProvidersFor, setEditingProvidersFor] = useState<ModelGroupDetail | undefined>();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [groupList, providerList] = await Promise.all([
        api.listModelGroups(),
        api.listProviders(),
      ]);
      setGroups(groupList);
      setProviders(providerList);

      // 加载每个组的详细信息
      const details = new Map<string, ModelGroupDetail>();
      for (const g of groupList) {
        const detail = await api.getModelGroup(g.id);
        details.set(g.id, detail);
      }
      setGroupDetails(details);
    } catch (e) {
      console.error('Failed to load model groups:', e);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // 创建/更新模型组
  const handleSaveGroup = async (data: Partial<ModelGroup>) => {
    try {
      if (editingGroup) {
        await api.updateModelGroup(editingGroup.id, data);
      } else {
        await api.createModelGroup(data);
      }
      setShowGroupModal(false);
      setEditingGroup(undefined);
      loadData();
    } catch (e) {
      console.error('Failed to save group:', e);
    }
  };

  // 删除模型组
  const handleDeleteGroup = async (id: string) => {
    if (!confirm(t('modelGroup.confirmDelete'))) return;
    try {
      await api.deleteModelGroup(id);
      loadData();
    } catch (e) {
      console.error('Failed to delete group:', e);
    }
  };

  // 保存 providers 配置
  const handleSaveProviders = async (providers: GroupProvider[]) => {
    if (!editingProvidersFor) return;

    try {
      // 删除已移除的
      const currentIds = new Set(
        groupDetails.get(editingProvidersFor.id)?.providers.map(p => p.id) || []
      );
      const newIds = new Set(providers.filter(p => !p.id.startsWith('new_')).map(p => p.id));

      for (const id of currentIds) {
        if (!newIds.has(id)) {
          await api.deleteGroupProvider(id);
        }
      }

      // 更新/创建
      for (const p of providers) {
        if (p.id.startsWith('new_')) {
          await api.addGroupProvider({
            groupId: editingProvidersFor.id,
            providerId: p.providerId,
            type: p.type,
            weight: p.weight,
            enabled: p.enabled,
          });
        } else {
          await api.updateGroupProvider(p.id, {
            type: p.type,
            weight: p.weight,
            enabled: p.enabled,
          });
        }
      }

      setShowProviderModal(false);
      setEditingProvidersFor(undefined);
      loadData();
    } catch (e) {
      console.error('Failed to save providers:', e);
    }
  };

  // 编辑模型组
  const handleEditGroup = (detail: ModelGroupDetail) => {
    setEditingGroup(detail);
    setShowGroupModal(true);
  };

  // 编辑 providers
  const handleEditProviders = (detail: ModelGroupDetail) => {
    setEditingProvidersFor(detail);
    setShowProviderModal(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            {t('nav.modelGroups')} <span className="text-sm font-normal text-muted">({groups.length})</span>
          </h2>
          <p className="text-sm text-muted mt-1">{t('modelGroup.description')}</p>
        </div>
        <button
          className="btn-primary"
          onClick={() => {
            setEditingGroup(undefined);
            setShowGroupModal(true);
          }}
        >
          + {t('modelGroup.add')}
        </button>
      </div>

      {loading ? (
        <div className="card p-12 text-center text-muted">
          {t('common.loading')}
        </div>
      ) : groups.length === 0 ? (
        <EmptyState
          onAdd={() => {
            setEditingGroup(undefined);
            setShowGroupModal(true);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {groups.map(g => {
            const detail = groupDetails.get(g.id);
            if (!detail) return null;
            return (
              <div key={g.id} className="space-y-3">
                <GroupCard
                  group={detail}
                  onEdit={() => handleEditGroup(detail)}
                  onDelete={() => handleDeleteGroup(g.id)}
                />
                {/* Manage Providers Button */}
                <button
                  className="w-full btn-ghost text-sm"
                  onClick={() => handleEditProviders(detail)}
                >
                  <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  {t('modelGroup.manageProviders')}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Modals */}
      {showGroupModal && (
        <GroupModal
          group={editingGroup}
          onSave={handleSaveGroup}
          onClose={() => {
            setShowGroupModal(false);
            setEditingGroup(undefined);
          }}
        />
      )}

      {showProviderModal && editingProvidersFor && (
        <ProviderEditModal
          group={editingProvidersFor}
          providers={providers}
          groupProviders={editingProvidersFor.providers}
          onSave={handleSaveProviders}
          onClose={() => {
            setShowProviderModal(false);
            setEditingProvidersFor(undefined);
          }}
          onDelete={async (id) => {
            if (!id.startsWith('new_')) {
              await api.deleteGroupProvider(id);
            }
          }}
        />
      )}
    </div>
  );
}
