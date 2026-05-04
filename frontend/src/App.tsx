import { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from './api';
import Overview from './pages/Overview';
import Providers from './pages/Providers';
import Logs from './pages/Logs';
import ApiKey from './pages/ApiKey';
import SystemSettings from './pages/SystemSettings';
import ModelGroups from './pages/ModelGroups';
import Stability from './pages/Stability';
import QuickStartGuide from './pages/components/QuickStartGuide';

type Tab = 'overview' | 'modelGroups' | 'providers' | 'logs' | 'apiKey' | 'settings' | 'stability';

const CHANGELOG_CONTENT = `
## Changelog

### v0.1.0 (当前版本)
- 初始版本发布
- 支持 OpenAI、Anthropic、Responses 三种协议
- 提供商管理与自动路由
- 本地 API Key 认证
- 调用日志记录

---

### v0.0.x (历史版本)
- 项目初始化
`.trim();

export default function App() {
  const { t, i18n } = useTranslation();
  const [tab, setTab] = useState<Tab>('overview');
  const [showChangelog, setShowChangelog] = useState(false);
  const [showWechat, setShowWechat] = useState(false);
  const [proxyEnabled, setProxyEnabled] = useState(false);
  const [groupCount, setGroupCount] = useState(0);
  const [providerCount, setProviderCount] = useState(0);

  // 加载代理状态
  useEffect(() => {
    api.getProxyStatus().then(res => {
      setProxyEnabled(res.enabled);
    }).catch(console.error);

    // 加载数量
    Promise.all([
      api.listModelGroups().then(groups => setGroupCount(groups.length)).catch(() => {}),
      api.listProviders().then(providers => setProviderCount(providers.length)).catch(() => {}),
    ]);
  }, []);

  // 刷新数量
  const refreshCounts = useCallback(() => {
    Promise.all([
      api.listModelGroups().then(groups => setGroupCount(groups.length)).catch(() => {}),
      api.listProviders().then(providers => setProviderCount(providers.length)).catch(() => {}),
    ]);
  }, []);

  useEffect(() => {
    document.documentElement.lang = i18n.language;
    document.documentElement.classList.add('dark');
  }, [i18n.language]);

  return (
    <div className="min-h-full flex flex-col relative">
      <header className="px-8 py-5 flex items-center justify-between border-b border-border/60 backdrop-blur relative z-40">
        <div className="flex items-center gap-3">
          <img
            src="/logo_high.png"
            alt="Logo"
            className="w-9 h-9 rounded-xl object-cover"
          />
          <div>
            <div className="text-base font-semibold tracking-tight">
              {t('appName')}
            </div>
            <div className="text-xs text-muted">{t('tagline')}</div>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {/* 使用手册按钮 */}
          <QuickStartGuide onNavigate={(tab) => setTab(tab)} />

          {/* Proxy Toggle Switch */}
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${proxyEnabled ? 'bg-emerald-500' : 'bg-neutral-600'}`} />
            <span className="text-xs text-muted">{t('proxy.label')}</span>
            <button
              onClick={async () => {
                const newEnabled = !proxyEnabled;
                try {
                  await api.setProxyStatus(newEnabled);
                  setProxyEnabled(newEnabled);
                } catch (e) {
                  console.error('Failed to toggle proxy:', e);
                }
              }}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                proxyEnabled ? 'bg-emerald-500' : 'bg-neutral-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full transition-transform ${
                  proxyEnabled ? 'translate-x-6 bg-white' : 'translate-x-1 bg-neutral-400'
                }`}
              />
            </button>
          </div>
        </div>
        </header>

        <div className="flex flex-1 overflow-hidden">
        <nav className="w-56 border-r border-border/60 p-4 flex flex-col">
          <div className="space-y-1">
            <NavItem active={tab === 'overview'} onClick={() => setTab('overview')}>
              {t('nav.overview')}
            </NavItem>
            <NavItem active={tab === 'modelGroups'} onClick={() => setTab('modelGroups')}>
              {t('nav.modelGroups')} <span className="text-muted/50 ml-1">({groupCount})</span>
            </NavItem>
            <NavItem active={tab === 'providers'} onClick={() => setTab('providers')}>
              {t('nav.providers')} <span className="text-muted/50 ml-1">({providerCount})</span>
            </NavItem>
            <NavItem active={tab === 'logs'} onClick={() => setTab('logs')}>
              {t('nav.logs')}
            </NavItem>
            <NavItem active={tab === 'stability'} onClick={() => setTab('stability')}>
              {t('nav.stability')}
            </NavItem>
            <NavItem active={tab === 'apiKey'} onClick={() => setTab('apiKey')}>
              API Key
            </NavItem>
            <NavItem active={tab === 'settings'} onClick={() => setTab('settings')}>
              {t('nav.settings')}
            </NavItem>
          </div>

          {/* Footer links */}
          <div className="mt-auto pt-4 px-3 space-y-3 border-t border-border/50">
            {/* GitHub */}
            <a
              href="https://github.com/clewm/orch-api.git"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-xs text-muted hover:text-text transition"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
              </svg>
              GitHub
            </a>

            {/* Contact Author */}
            <div className="relative">
              <button
                onMouseEnter={() => setShowWechat(true)}
                onMouseLeave={() => setShowWechat(false)}
                className="flex items-center gap-2 text-xs text-muted hover:text-text transition"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                {t('contact.title')}
              </button>
              {showWechat && (
                <div className="absolute bottom-full left-0 mb-2 p-3 bg-surface-light border border-border-light rounded-xl shadow-lg z-50">
                  <img
                    src="/wx_code.png"
                    alt="WeChat QR Code"
                    className="w-72 h-72 object-contain"
                  />
                </div>
              )}
            </div>

            {/* Version */}
            <button
              onClick={() => setShowChangelog(true)}
              className="flex items-center gap-2 text-xs text-muted hover:text-text transition"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              v0.1.0
            </button>
          </div>
        </nav>
        <main className="flex-1 overflow-auto p-8">
          {tab === 'overview' && <Overview />}
          {tab === 'modelGroups' && <ModelGroups />}
          {tab === 'providers' && <Providers />}
          {tab === 'logs' && <Logs />}
          {tab === 'stability' && <Stability />}
          {tab === 'apiKey' && <ApiKey />}
          {tab === 'settings' && <SystemSettings />}
        </main>
      </div>

      {/* Changelog Modal */}
      {showChangelog && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={() => setShowChangelog(false)}
        >
          <div
            className="card w-full max-w-lg p-6 space-y-4 max-h-[80vh] overflow-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-lg font-semibold">更新日志 / Changelog</div>
            <div className="text-sm text-muted whitespace-pre-wrap leading-relaxed">
              {CHANGELOG_CONTENT}
            </div>
            <div className="flex justify-end">
              <button className="btn-primary" onClick={() => setShowChangelog(false)}>
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function NavItem({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left px-3 py-2 rounded-xl text-sm transition ${active ? 'nav-item-active' : 'nav-item'}`}
    >
      {children}
    </button>
  );
}
