import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api, Provider } from '../api';

const empty: Partial<Provider> = {
  name: '',
  baseUrl: 'https://api.openai.com/v1',
  apiKey: '',
  models: [],
  priority: 1,
  enabled: true,
  type: 'openai',
};

// Helper function to get protocol color class
function getProtocolColor(type: string | undefined) {
  switch (type) {
    case 'openai':
      return 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30';
    case 'anthropic':
      return 'bg-amber-500/10 text-amber-300 border-amber-500/30';
    case 'responses':
      return 'bg-violet-500/10 text-violet-300 border-violet-500/30';
    default:
      return 'bg-white/5 border-border text-muted';
  }
}

export default function ProvidersPage() {
  const { t } = useTranslation();
  const [list, setList] = useState<Provider[]>([]);
  const [editing, setEditing] = useState<Partial<Provider> | null>(null);

  const reload = () => api.listProviders().then(setList).catch(() => setList([]));
  useEffect(() => {
    reload();
  }, []);

  const save = async () => {
    if (!editing) return;
    const payload: any = {
      ...editing,
      models:
        typeof (editing as any).modelsText === 'string'
          ? (editing as any).modelsText
              .split(',')
              .map((s: string) => s.trim())
              .filter(Boolean)
          : editing.models,
    };
    delete payload.modelsText;
    if (editing.id) await api.updateProvider(editing.id, payload);
    else await api.createProvider(payload);
    setEditing(null);
    reload();
  };

  const del = async (id: string) => {
    if (!confirm(t('provider.confirmDelete'))) return;
    await api.deleteProvider(id);
    reload();
  };

  const toggleEnabled = async (provider: Provider) => {
    await api.updateProvider(provider.id, { enabled: !provider.enabled });
    reload();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold tracking-tight">{t('nav.providers')}</h2>
        <button className="btn-primary" onClick={() => setEditing({ ...empty })}>
          + {t('provider.add')}
        </button>
      </div>

      {list.length === 0 ? (
        <div className="card p-10 text-center text-muted">
          {t('provider.empty')}
        </div>
      ) : (
        <div className="card overflow-hidden">
          <table className="table w-full text-sm">
            <thead>
              <tr>
                <th>{t('provider.priority')}</th>
                <th>{t('provider.name')}</th>
                <th>{t('provider.type')}</th>
                <th>{t('provider.baseUrl')}</th>
                <th>{t('provider.models')}</th>
                <th>{t('provider.enabled')}</th>
                <th className="w-40"></th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className="hover:bg-white/[0.02]">
                  <td className="font-mono">{p.priority}</td>
                  <td>{p.name}</td>
                  <td>
                    <span className={`badge ${getProtocolColor(p.type)}`}>{p.type || 'openai'}</span>
                  </td>
                  <td className="font-mono text-xs text-muted">{p.baseUrl}</td>
                  <td className="text-xs">{(p.models || []).join(', ')}</td>
                  <td>
                    <button
                      onClick={() => toggleEnabled(p)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                        p.enabled !== false ? 'bg-accent' : 'bg-muted/30'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          p.enabled !== false ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </td>
                  <td className="text-right">
                    <div className="inline-flex items-center gap-2 whitespace-nowrap">
                      <button
                        className="btn-ghost"
                        onClick={() =>
                          setEditing({
                            ...p,
                            apiKey: p.apiKey || '',
                            ...({ modelsText: (p.models || []).join(', ') } as any),
                          })
                        }
                      >
                        {t('provider.edit')}
                      </button>
                      <button className="btn-danger" onClick={() => del(p.id)}>
                        {t('provider.delete')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-xl p-6 space-y-4">
            <div className="text-lg font-semibold">
              {editing.id ? t('provider.edit') : t('provider.add')}
            </div>

            <Field label={t('provider.name')}>
              <input
                className="input"
                value={editing.name || ''}
                onChange={(e) =>
                  setEditing({ ...editing, name: e.target.value })
                }
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label={t('provider.type')}>
                <div className="relative">
                  <select
                    className="input appearance-none pr-10"
                    value={editing.type || 'openai'}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        type: e.target.value as 'openai' | 'anthropic' | 'responses',
                      })
                    }
                  >
                    <option value="openai">openai · /chat/completions</option>
                    <option value="anthropic">anthropic · /messages</option>
                    <option value="responses">responses · /responses</option>
                  </select>
                  <svg
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </Field>
              <Field label={t('provider.priority')}>
                <input
                  type="number"
                  className="input"
                  value={editing.priority ?? 1}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      priority: Number(e.target.value),
                    })
                  }
                />
              </Field>
            </div>

            <Field label={t('provider.baseUrl')}>
              <input
                className="input font-mono"
                value={editing.baseUrl || ''}
                onChange={(e) =>
                  setEditing({ ...editing, baseUrl: e.target.value })
                }
                placeholder="https://api.openai.com/v1"
              />
            </Field>
            <Field label={t('provider.apiKey')}>
              <input
                type="text"
                className="input font-mono"
                value={editing.apiKey || ''}
                onChange={(e) =>
                  setEditing({ ...editing, apiKey: e.target.value })
                }
                placeholder="sk-..."
              />
            </Field>
            <Field label={t('provider.models')}>
              <input
                className="input font-mono"
                value={(editing as any).modelsText ?? (editing.models || []).join(', ')}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    ...({ modelsText: e.target.value } as any),
                  })
                }
                placeholder="gpt-4o, gpt-4o-mini"
              />
            </Field>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={editing.enabled !== false}
                onChange={(e) =>
                  setEditing({ ...editing, enabled: e.target.checked })
                }
              />
              {t('provider.enabled')}
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button className="btn-ghost" onClick={() => setEditing(null)}>
                {t('provider.cancel')}
              </button>
              <button className="btn-primary" onClick={save}>
                {t('provider.save')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="label">{label}</div>
      {children}
    </div>
  );
}
