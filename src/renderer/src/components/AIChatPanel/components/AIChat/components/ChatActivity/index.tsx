import React from 'react';
import type { IAIToolActivity, IAIToolActivitySummary } from '@shared/types/ai';
import { useI18nStore } from '@renderer/stores/I18n';
import type { TranslationKey } from '@renderer/stores/I18n/translations';
import IconMdiKeyboardArrowRight from '~icons/mdi/keyboard-arrow-right';
import styles from './styles.module.css';

const toolLabels: Partial<Record<string, TranslationKey>> = {
  list_projects: 'aiChat.activity.tool.listProjects',
  create_project: 'aiChat.activity.tool.createProject',
  create_connection: 'aiChat.activity.tool.createConnection',
  edit_connection: 'aiChat.activity.tool.editConnection',
  reload_connection: 'aiChat.activity.tool.reloadConnection',
  create_snippet: 'aiChat.activity.tool.createSnippet',
  list_theme_options: 'aiChat.activity.tool.listThemeOptions',
  get_active_theme_colors: 'aiChat.activity.tool.getThemeColors',
  create_theme: 'aiChat.activity.tool.prepareTheme',
  update_theme_colors: 'aiChat.activity.tool.prepareColors',
  list_connections: 'aiChat.activity.tool.listConnections',
  get_connection_info: 'aiChat.activity.tool.listDatabaseObjects',
  search_database_objects: 'aiChat.activity.tool.searchDatabaseObjects',
  get_table_schema: 'aiChat.activity.tool.inspectTable',
  get_function_definition: 'aiChat.activity.tool.inspectFunction',
  explain_query_plan: 'aiChat.activity.tool.explainQuery',
  request_query_execution: 'aiChat.activity.tool.requestApproval',
};

interface IChatActivityProps {
  startedAt?: string;
  finishedAt?: string;
  running: boolean;
  awaitingApproval: boolean;
  summary?: IAIToolActivitySummary[];
  details?: ReadonlyMap<string, IAIToolActivity>;
}

export const ChatActivity = React.memo(({
  startedAt, finishedAt, running, awaitingApproval, summary, details,
}: IChatActivityProps) => {
  const t = useI18nStore((state) => state.t);
  const [now, setNow] = React.useState(Date.now);

  React.useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  const calls: Iterable<IAIToolActivitySummary> = running ? (details?.values() ?? []) : (summary ?? []);
  const count = running ? (details?.size ?? 0) : (summary?.length ?? 0);
  if (!startedAt && !count && !awaitingApproval) return null;

  const elapsed = startedAt
    ? Math.max(running ? 0 : 1, Math.round(((running || !finishedAt ? now : Date.parse(finishedAt)) - Date.parse(startedAt)) / 1000))
    : 0;
  const minutes = Math.floor(elapsed / 60);
  const seconds = elapsed % 60;
  const duration = minutes >= 60
    ? t('aiChat.duration.hours', { hours: Math.floor(minutes / 60), minutes: minutes % 60 })
    : minutes
      ? t('aiChat.duration.minutes', { minutes, seconds })
      : t('aiChat.duration.seconds', { count: seconds });
  const title = startedAt ? t(running ? 'aiChat.activity.workingFor' : 'aiChat.workedFor', { duration }) : '';
  const header = (
    <>
      {title && <span>{title}</span>}
      {!!count && <span>{t(count === 1 ? 'aiChat.activity.oneCall' : 'aiChat.activity.calls', { count })}</span>}
    </>
  );

  return (
    <div className={styles.activity}>
      {count ? (
        <details>
          <summary className={styles.header}>
            {header}
            <IconMdiKeyboardArrowRight className={styles.disclosureIcon} aria-hidden="true" />
          </summary>
          <ol className={styles.calls}>
            {Array.from(calls, (call) => {
              const detail = details?.get(call.id);
              const label = Object.hasOwn(toolLabels, call.toolName) ? toolLabels[call.toolName] : undefined;
              const row = (
                <span className={styles.row}>
                  <span>{label ? t(label) : call.toolName}</span>
                  <span className={styles[call.status]}>{t(`aiChat.activity.status.${call.status}`)}</span>
                </span>
              );
              return (
                <li key={call.id}>
                  {detail?.input || detail?.output ? (
                    <details>
                      <summary>
                        {row}
                        <IconMdiKeyboardArrowRight className={styles.disclosureIcon} aria-hidden="true" />
                      </summary>
                      <div className={styles.details}>
                        {detail.input && (
                          <>
                            <span>{t('aiChat.activity.input')}</span>
                            <pre>{detail.input}</pre>
                          </>
                        )}
                        {detail.output && (
                          <>
                            <span>{t(call.status === 'failed' ? 'aiChat.activity.error' : 'aiChat.activity.output')}</span>
                            <pre>{detail.output}</pre>
                          </>
                        )}
                      </div>
                    </details>
                  ) : row}
                </li>
              );
            })}
          </ol>
        </details>
      ) : <div className={styles.header}>{header}</div>}
      {awaitingApproval && <div className={styles.approval}>{t('aiChat.activity.awaitingApproval')}</div>}
    </div>
  );
});

ChatActivity.displayName = 'ChatActivity';
