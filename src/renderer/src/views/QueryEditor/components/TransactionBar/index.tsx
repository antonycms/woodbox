import React from 'react';
import type { QueryTransactionCommand } from '@shared/types/database';
import { getErrorMessage } from '@shared/utils/error';
import { useDatabaseStore } from '@renderer/stores/Database';
import { useToastStore } from '@renderer/stores/Toast';
import { Button } from '@renderer/components/Button';
import { Text } from '@renderer/components/Text';
import { useAppTabStore } from '@renderer/stores/AppTab';
import { useI18nStore } from '@renderer/stores/I18n';
import { useThemeStore } from '@renderer/stores/Theme';
import styles from './styles.module.css';

const idleWarningMs = 5 * 60_000;

interface ITransactionBarProps {
  tabId: string;
  isActive: boolean;
  onReconnect: () => void;
}

export const TransactionBar = ({ tabId, isActive, onReconnect }: ITransactionBarProps) => {
  const transaction = useAppTabStore((state) => state.queryTransactions.get(tabId));
  const finishQueryTransaction = useDatabaseStore((state) => state.finishQueryTransaction);
  const showToast = useToastStore((state) => state.showToast);
  const t = useI18nStore((state) => state.t);
  const colors = useThemeStore((state) => state.activeTheme.feedback);
  const [now, setNow] = React.useState(Date.now);
  const [pending, setPending] = React.useState(false);
  const startedAt = transaction?.startedAt;

  React.useEffect(() => {
    if (startedAt === undefined || !isActive) return;
    const tick = () => setNow(Date.now());
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [isActive, startedAt]);

  if (!transaction || transaction.status === 'idle') return null;

  const lost = transaction.status === 'lost';
  const aborted = transaction.status === 'aborted';
  const elapsedSeconds = Math.max(0, Math.floor((now - (startedAt ?? now)) / 1000));
  const duration = `${Math.floor(elapsedSeconds / 60)}:${String(elapsedSeconds % 60).padStart(2, '0')}`;
  const idle = transaction.lastActivityAt !== undefined && now - transaction.lastActivityAt >= idleWarningMs;
  const color = aborted || lost ? colors.errorAccentColor : colors.warningBorderColor;

  const actionsDisabled = pending || transaction.busy;
  const finish = async (command: QueryTransactionCommand) => {
    if (actionsDisabled) return;
    setPending(true);
    try {
      const result = await finishQueryTransaction(transaction.sessionId, transaction.revision, command);
      if (result !== 'finished') {
        showToast({ type: 'warn', title: t(result === 'busy'
          ? 'queryEditor.transactionBusy' : 'queryEditor.transactionChanged') });
      }
    } catch (error) {
      showToast({
        type: 'error',
        title: t('queryEditor.finishTransactionError'),
        description: getErrorMessage(error, t('common.unknownError')),
      });
    } finally {
      setPending(false);
    }
  };

  return (
    <div className={styles.bar} style={{ borderColor: color }}>
      <Text userSelect={false} color={color} small>
        {t(lost ? 'queryEditor.transactionLost' : aborted ? 'queryEditor.transactionAborted' : 'queryEditor.transactionOpen')}
        {!lost && ` · ${duration}`}
      </Text>
      {idle && (
        <Text userSelect={false} color={color} small>{t('queryEditor.transactionInactive')}</Text>
      )}
      <div className={styles.actions}>
        {lost ? (
          <Button text color={color} onClick={onReconnect}>{t('queryEditor.reconnectSession')}</Button>
        ) : (
          <>
            {!aborted && <Button text color={color} disabled={actionsDisabled} onClick={() => void finish('COMMIT')}>{t('queryEditor.transactionCommit')}</Button>}
            <Button text color={color} disabled={actionsDisabled} onClick={() => void finish('ROLLBACK')}>{t('queryEditor.transactionRollback')}</Button>
          </>
        )}
      </div>
    </div>
  );
};
