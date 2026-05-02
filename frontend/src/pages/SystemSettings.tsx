import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api';

interface SystemConfig {
  logStoragePath: string;
  configStoragePath: string;
  publicUrl: string;
  language: string;
}

export default function SystemSettingsPage() {
  const { t, i18n } = useTranslation();
  const [config, setConfig] = useState<SystemConfig>({
    logStoragePath: '',
    configStoragePath: '',
    publicUrl: '',
    language: i18n.language,
  });
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getSystemConfig().then((c) => {
      setConfig({
        logStoragePath: c.logStoragePath || '',
        configStoragePath: c.configStoragePath || '',
        publicUrl: c.publicUrl || '',
        language: c.language || i18n.language,
      });
    }).catch(() => {
      // use defaults
    }).finally(() => {
      setLoading(false);
    });
  }, []);

  const handleSave = async () => {
    try {
      await api.saveSystemConfig(config);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);

      // Apply language change
      if (config.language !== i18n.language) {
        i18n.changeLanguage(config.language);
        localStorage.setItem('lang', config.language);
      }

      // Apply public URL change
      if (config.publicUrl) {
        localStorage.setItem('publicUrl', config.publicUrl);
      } else {
        localStorage.removeItem('publicUrl');
      }
    } catch (e) {
      console.error('Failed to save system config:', e);
    }
  };

  const updateConfig = (key: keyof SystemConfig, value: string) => {
    setConfig(prev => ({ ...prev, [key]: value }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="w-10 h-10 mx-auto mb-4 border-2 border-neutral-300 border-t-neutral-500 rounded-full animate-spin" />
          <p className="text-neutral-400">{t('common.loading')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold tracking-tight page-title">{t('systemConfig.title')}</h2>
      </div>

      {/* Language Settings */}
      <div className="card p-5 space-y-4">
        <h3 className="text-sm font-medium section-title">{t('systemConfig.language')}</h3>
        <div className="space-y-3">
          <label className="flex items-center gap-3 cursor-pointer form-label-group">
            <input
              type="radio"
              name="language"
              value="zh"
              checked={config.language === 'zh'}
              onChange={() => updateConfig('language', 'zh')}
              className="w-4 h-4 accent-neutral-600"
            />
            <span className="form-label">中文</span>
          </label>
          <label className="flex items-center gap-3 cursor-pointer form-label-group">
            <input
              type="radio"
              name="language"
              value="en"
              checked={config.language === 'en'}
              onChange={() => updateConfig('language', 'en')}
              className="w-4 h-4 accent-neutral-600"
            />
            <span className="form-label">English</span>
          </label>
        </div>
      </div>

      {/* Storage Path Config */}
      <div className="card p-5 space-y-4">
        <h3 className="text-sm font-medium section-title">{t('systemConfig.storagePaths')}</h3>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="label">{t('systemConfig.logStoragePath')}</div>
            <input
              className="input"
              value={config.logStoragePath}
              onChange={(e) => updateConfig('logStoragePath', e.target.value)}
              placeholder="/var/log/orch-api"
            />
            <p className="hint-text">{t('systemConfig.logStorageHint')}</p>
          </div>
          <div className="space-y-1.5">
            <div className="label">{t('systemConfig.configStoragePath')}</div>
            <input
              className="input"
              value={config.configStoragePath}
              onChange={(e) => updateConfig('configStoragePath', e.target.value)}
              placeholder="/etc/orch-api"
            />
            <p className="hint-text">{t('systemConfig.configStorageHint')}</p>
          </div>
        </div>
      </div>

      {/* Public Access Config */}
      <div className="card p-5 space-y-4">
        <h3 className="text-sm font-medium section-title">{t('systemConfig.publicAccess')}</h3>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="label">{t('systemConfig.publicUrl')}</div>
            <input
              className="input font-mono"
              value={config.publicUrl}
              onChange={(e) => updateConfig('publicUrl', e.target.value)}
              placeholder="http://localhost:3000"
            />
            <p className="hint-text">
              {t('systemConfig.publicUrlHint')}
            </p>
          </div>
        </div>
      </div>

      {/* Save Button */}
      <div className="flex items-center gap-3">
        <button className="btn-primary" onClick={handleSave}>
          {t('common.save')}
        </button>
        {saved && (
          <span className="save-feedback animate-fade-in">
            ✓ {t('common.saved')}
          </span>
        )}
      </div>
    </div>
  );
}
