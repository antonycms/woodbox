import React from 'react';
import { useAppTabStore } from '@renderer/stores/AppTab';
import { useI18nStore } from '@renderer/stores/I18n';
import { useThemeStore } from '@renderer/stores/Theme';
import IconMdiAlertCircle from '~icons/mdi/alert-circle';
import styles from './styles.module.css';

interface ITransactionTabIconProps {
  tabId: string;
}

export const TransactionTabIcon = ({ tabId }: ITransactionTabIconProps) => {
  const status = useAppTabStore((state) => state.queryTransactions.get(tabId)?.status);
  const t = useI18nStore((state) => state.t);
  const colors = useThemeStore((state) => state.activeTheme.feedback);
  if (!status || status === 'idle') return null;

  const label = t(status === 'open' ? 'queryEditor.transactionOpen' :
    status === 'aborted' ? 'queryEditor.transactionAborted' : 'queryEditor.transactionLost');
  return (
    <span title={label} aria-label={label} role="img" className={styles.icon}>
      <IconMdiAlertCircle width={13} height={13} color={status === 'open' ? colors.warningBorderColor : colors.errorAccentColor} />
    </span>
  );
};
