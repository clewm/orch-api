import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Providers from './pages/Providers';
import Logs from './pages/Logs';
import Settings from './pages/Settings';

type Tab = 'providers' | 'logs' | 'settings';

export default function App() {
  const { t, i18n } = useTranslation();
  const [tab, setTab] = useState<Tab>('providers');

  useEffect(() => {
    document.documentElement.lang = i18n.language;
  }, [i18n.language]);

  const toggleLang = () => {
    const next = i18n.language === 'zh' ? 'en' : 'zh';
    i18n.changeLanguage(next);
    localStorage.setItem('lang', next);
  };

  return (
    <div className="min-h-full flex flex-col">
      <header className="px-8 py-5 flex items-center justify-between border-b border-border/60 backdrop-blur">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-accent to-accent2 shadow-lg shadow-accent/20" />
          <div>
            <div className="text-base font-semibold tracking-tight">
              {t('appName')}
            </div>
            <div className="text-xs text-muted">{t('tagline')}</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Endpoint label={t('endpoints.openai')} tone="chat" />
          <Endpoint label={t('endpoints.claude')} tone="claude" />
          <Endpoint label={t('endpoints.responses')} tone="resp" />
          <button onClick={toggleLang} className="btn-ghost ml-2">
            {i18n.language === 'zh' ? 'EN' : '中文'}
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <nav className="w-56 border-r border-border/60 p-4 space-y-1">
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
        </nav>
        <main className="flex-1 overflow-auto p-8">
          {tab === 'providers' && <Providers />}
          {tab === 'logs' && <Logs />}
          {tab === 'settings' && <Settings />}
        </main>
      </div>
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

function Endpoint({ label, tone }: { label: string; tone: 'chat' | 'claude' | 'resp' }) {
  const cls =
    tone === 'chat'
      ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25'
      : tone === 'claude'
      ? 'bg-amber-500/10 text-amber-300 border-amber-500/25'
      : 'bg-violet-500/10 text-violet-300 border-violet-500/25';
  return (
    <span className={'px-2 py-1 rounded-md border font-mono text-[11px] ' + cls}>
      {label}
    </span>
  );
}
