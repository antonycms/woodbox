import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppTabStore } from '@renderer/stores/AppTab';
import { getErrorMessage } from '@shared/utils/error';
import { useToastStore } from '@renderer/stores/Toast';
import { useI18nStore } from '@renderer/stores/I18n';
import { isPrimaryShortcutPressed } from '@renderer/utils/keyboard';
import ModalConfirmDiscardChanges from '@renderer/components/ModalConfirmDiscardChanges';
import { useRestoreTabsFromStorage } from './hooks/useRestoreTabsFromStorage';
import { useSaveTabsOnStorage } from './hooks/useSaveTabsOnStorage';

export const AppTabLifecycle = () => {
  const {
    tabs,
    tabGroups,
    activeTabId,
    pendingRemoveTabs,
    removeTab,
    reopenClosedTab,
    cancelPendingRemoveTabs,
    confirmPendingRemoveTabs,
  } = useAppTabStore(
    useShallow((state) => ({
      tabs: state.tabs,
      tabGroups: state.tabGroups,
      activeTabId: state.activeTabId,
      pendingRemoveTabs: state.pendingRemoveTabs,
      removeTab: state.removeTab,
      reopenClosedTab: state.reopenClosedTab,
      cancelPendingRemoveTabs: state.cancelPendingRemoveTabs,
      confirmPendingRemoveTabs: state.confirmPendingRemoveTabs,
    })),
  );
  const t = useI18nStore((state) => state.t);
  const showToast = useToastStore((state) => state.showToast);
  const [closingTabs, setClosingTabs] = React.useState(false);
  const hasRestoredTabs = useRestoreTabsFromStorage();
  useSaveTabsOnStorage(activeTabId, tabs, tabGroups, hasRestoredTabs);

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isPrimaryShortcutPressed(event) && event.key?.toLowerCase() === 'w' && activeTabId) {
        event.preventDefault();
        removeTab(activeTabId);
      }
      if (isPrimaryShortcutPressed(event) && event.shiftKey && event.key?.toLowerCase() === 't') {
        event.preventDefault();
        reopenClosedTab();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTabId, removeTab, reopenClosedTab]);

  const confirmClose = async () => {
    if (closingTabs) return;
    setClosingTabs(true);
    try {
      await confirmPendingRemoveTabs();
    } catch (error) {
      showToast({
        type: 'error',
        title: t('tabs.rollbackCloseError'),
        description: getErrorMessage(error) || t('common.unknownError'),
      });
    } finally {
      setClosingTabs(false);
    }
  };

  const hasTransaction = pendingRemoveTabs?.hasTransaction;
  const message = hasTransaction
    ? t(pendingRemoveTabs.hasUnsavedTab ? 'tabs.closeTransactionAndUnsaved' : 'tabs.closeTransaction')
    : t('message.closeUnsavedTab');

  return (
    <ModalConfirmDiscardChanges
      show={!!pendingRemoveTabs}
      message={message}
      title={hasTransaction ? t('tabs.openTransaction') : undefined}
      confirmLabel={hasTransaction ? t('tabs.rollbackAndClose') : undefined}
      loading={closingTabs}
      onCancel={cancelPendingRemoveTabs}
      onConfirm={() => void confirmClose()}
    />
  );
};
