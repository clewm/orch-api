import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Providers from './pages/Providers';
import Logs from './pages/Logs';
import Settings from './pages/Settings';

type Tab = 'providers' | 'logs' | 'settings';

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
  const [tab, setTab] = useState<Tab>('providers');
  const [isDark, setIsDark] = useState(true);
  const [showChangelog, setShowChangelog] = useState(false);
  const [showWechat, setShowWechat] = useState(false);

  useEffect(() => {
    document.documentElement.lang = i18n.language;
    // Load theme preference
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'light') {
      setIsDark(false);
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
    } else {
      setIsDark(true);
      document.documentElement.classList.remove('light');
      document.documentElement.classList.add('dark');
    }
  }, [i18n.language]);

  const toggleTheme = () => {
    const newIsDark = !isDark;
    setIsDark(newIsDark);
    if (newIsDark) {
      document.documentElement.classList.remove('light');
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
      localStorage.setItem('theme', 'light');
    }
  };

  const toggleLang = () => {
    const next = i18n.language === 'zh' ? 'en' : 'zh';
    i18n.changeLanguage(next);
    localStorage.setItem('lang', next);
  };

  return (
    <div className="min-h-full flex flex-col">
      <header className="px-8 py-5 flex items-center justify-between border-b border-border/60 backdrop-blur">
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
        <div className="flex items-center gap-2">
          <button onClick={toggleLang} className="btn-ghost ml-2">
            {i18n.language === 'zh' ? 'EN' : '中文'}
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <nav className="w-56 border-r border-border/60 p-4 flex flex-col">
          <div className="space-y-1">
            <NavItem active={tab === 'providers'} onClick={() => setTab('providers')}>
              {t('nav.providers')}
            </NavItem>
            <NavItem active={tab === 'logs'} onClick={() => setTab('logs')}>
              {t('nav.logs')}
            </NavItem>
            <NavItem active={tab === 'settings'} onClick={() => setTab('settings')}>
              {t('nav.settings')}
            </NavItem>
            <div className="pt-6 px-3 text-xs text-muted leading-relaxed">
              {t('endpoints.note')}
            </div>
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
                联系作者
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
          {tab === 'providers' && <Providers />}
          {tab === 'logs' && <Logs />}
          {tab === 'settings' && <Settings />}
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
      className={
        'w-full text-left px-3 py-2 rounded-xl text-sm transition ' +
        (active
          ? 'bg-white/5 text-text border border-border'
          : 'text-muted hover:text-text hover:bg-white/[0.03]')
      }
    >
      {children}
    </button>
  );
}
