import React from 'react';
import { useI18nStore } from '@renderer/stores/I18n';
import { CopyIcon } from '@renderer/styles/icons';
import aiStyles from '@renderer/components/SettingsModal/components/SettingsAIPanel/styles.module.css';
import { clients } from '../../constants';
import type { McpClient } from '../../types';
import { createClientConfig } from '../../utils';
import styles from './styles.module.css';

const clientOptions = (Object.keys(clients) as McpClient[]).map((id) => ({
  id,
  label: clients[id].label,
}));

interface Props {
  url: string;
  token: string;
  disabled: boolean;
  onCopy(value: string): void;
}

export const ClientExamples = ({ url, token, disabled, onCopy }: Props) => {
  const t = useI18nStore((state) => state.t);
  const [client, setClient] = React.useState<McpClient>('codex');
  const clientTabsId = React.useId();
  const preview = createClientConfig(client, url, token ? '••••••••' : undefined);

  return (
    <details className={styles.serverDetails}>
      <summary>{t('settings.mcp.clientExamples')}</summary>
      <div className={styles.serverForm}>
        <div className={aiStyles.tabs} role="tablist" aria-label={t('settings.mcp.client')}>
          {clientOptions.map(({ id, label }, index) => (
            <button
              key={id}
              id={`${clientTabsId}-${id}`}
              type="button"
              role="tab"
              aria-selected={client === id}
              aria-controls={`${clientTabsId}-example`}
              tabIndex={client === id ? 0 : -1}
              onClick={() => setClient(id)}
              onKeyDown={(event) => {
                const count = clientOptions.length;
                const next =
                  event.key === 'ArrowRight'
                    ? (index + 1) % count
                    : event.key === 'ArrowLeft'
                      ? (index + count - 1) % count
                      : event.key === 'Home'
                        ? 0
                        : event.key === 'End'
                          ? count - 1
                          : undefined;
                if (next === undefined) return;
                event.preventDefault();
                setClient(clientOptions[next].id);
                event.currentTarget.parentElement
                  ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
                  [next]?.focus();
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div
          className={styles.clientExample}
          id={`${clientTabsId}-example`}
          role="tabpanel"
          aria-labelledby={`${clientTabsId}-${client}`}
        >
          {clients[client].file && (
            <p>{t('settings.mcp.configFile', { file: clients[client].file })}</p>
          )}
          {url && (
            <div className={styles.configExample}>
              <button
                type="button"
                className={styles.configCopy}
                title={t('settings.mcp.copyConfig')}
                aria-label={t('settings.mcp.copyConfig')}
                disabled={disabled}
                onClick={() => onCopy(createClientConfig(client, url, token))}
              >
                <CopyIcon size={13} />
              </button>
              <pre className={styles.configCode}>{preview}</pre>
            </div>
          )}
        </div>
      </div>
    </details>
  );
};
