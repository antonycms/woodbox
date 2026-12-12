import React from 'react';
import { useI18nStore } from '@renderer/stores/I18n';
import { useThemeStore } from '@renderer/stores/Theme';
import { ProvidersPanel } from './components/ProvidersPanel';
import { McpPanel } from './components/McpPanel';
import styles from './styles.module.css';

export const SettingsAIPanel = () => {
  const t = useI18nStore((state) => state.t);
  const { modal: colors, settings } = useThemeStore((state) => state.activeTheme);
  const [section, setSection] = React.useState<'providers' | 'mcp'>('providers');

  return (
    <div
      className={styles.panel}
      style={
        {
          color: colors.color,
          '--ai-background': colors.backgroundColor,
          '--ai-border': colors.borderColor,
          '--ai-surface': colors.panelBackgroundColor,
          '--ai-muted': settings.mutedColor,
          '--ai-accent': colors.saveButtonBackgroundColor,
        } as React.CSSProperties
      }
    >
      <nav className={`${styles.tabs} ${styles.sections}`} aria-label={t('settings.menu.ai.label')}>
        <button
          type="button"
          aria-pressed={section === 'providers'}
          onClick={() => setSection('providers')}
        >
          {t('settings.ai.providers')}
        </button>
        <button type="button" aria-pressed={section === 'mcp'} onClick={() => setSection('mcp')}>
          {t('settings.ai.mcp')}
        </button>
      </nav>
      {section === 'providers' ? <ProvidersPanel /> : <McpPanel />}
    </div>
  );
};
