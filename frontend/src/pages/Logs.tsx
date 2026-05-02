import { Fragment, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api';

export default function LogsPage() {
  const { t } = useTranslation();
  const [logs, setLogs] = useState<any[]>([]);
  const [open, setOpen] = useState<string | null>(null);

  const reload = () => api.logs().then(setLogs).catch(() => setLogs([]));
  useEffect(() => {
    reload();
    const id = setInterval(reload, 3000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold tracking-tight">{t('nav.logs')}</h2>
        <button
          className="btn-ghost"
          onClick={async () => {
            await api.clearLogs();
            reload();
          }}
        >
          {t('logs.clear')}
        </button>
      </div>

      {logs.length === 0 ? (
        <div className="card p-10 text-center text-neutral-400">{t('logs.empty')}</div>
      ) : (
        <div className="card overflow-hidden">
          <table className="table w-full text-sm">
            <thead>
              <tr>
                <th>{t('logs.time')}</th>
                <th>{t('logs.endpoint')}</th>
                <th>{t('logs.provider')}</th>
                <th>{t('logs.model')}</th>
                <th>{t('logs.tokens')}</th>
                <th>{t('logs.status')}</th>
                <th>{t('logs.duration')}</th>
                <th>{t('logs.attempts')}</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <Fragment key={l.id}>
                  <tr
                    className="hover:bg-neutral-50 cursor-pointer"
                    onClick={() => setOpen(open === l.id ? null : l.id)}
                  >
                    <td className="text-xs text-neutral-400 whitespace-nowrap">
                      {new Date(l.ts).toLocaleTimeString()}
                    </td>
                    <td className="font-mono text-xs">{l.endpoint}</td>
                    <td>{l.provider || '-'}</td>
                    <td className="font-mono text-xs">{l.model || '-'}</td>
                    <td className="font-mono text-xs text-neutral-400">
                      {l.inputTokens || 0} / {l.outputTokens || 0}
                    </td>
                    <td>
                      {l.ok ? (
                        <span className="badge-ok">{l.status}</span>
                      ) : (
                        <span className="badge-fail">{l.status}</span>
                      )}
                    </td>
                    <td className="text-xs text-muted">{l.ms} ms</td>
                    <td className="text-xs">{l.attempts.length}</td>
                  </tr>
                  {open === l.id && (
                    <tr>
                      <td colSpan={8} className="bg-black/30">
                        <div className="space-y-1 p-2">
                          {l.attempts.map((a: any, i: number) => (
                            <div
                              key={i}
                              className="flex items-center gap-3 text-xs font-mono"
                            >
                              <span className="text-muted w-6">#{i + 1}</span>
                              <span className="w-40 truncate">{a.provider}</span>
                              {a.ok ? (
                                <span className="badge-ok">{a.status}</span>
                              ) : (
                                <span className="badge-fail">
                                  {a.status || 'err'}
                                </span>
                              )}
                              <span className="text-neutral-400">{a.ms}ms</span>
                              <span className="text-neutral-400">
                                {a.inputTokens || 0} / {a.outputTokens || 0} tokens
                              </span>
                              {a.error && (
                                <span className="text-red-500 truncate">
                                  {a.error}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}