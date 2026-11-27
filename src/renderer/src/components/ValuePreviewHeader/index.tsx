import React, { type ComponentProps } from 'react';
import { Button } from '@renderer/components/Button';
import { TabBar } from '@renderer/components/Tabs';
import { useI18nStore } from '@renderer/stores/I18n';
import IconMdiClose from '~icons/mdi/close';
import styles from './styles.module.css';

type ValuePreviewHeaderProps = Pick<
  ComponentProps<typeof TabBar>,
  | 'idTabBar'
  | 'activeTabId'
  | 'onActiveTab'
  | 'ascentColor'
  | 'backgroundColor'
  | 'backgroundColorBar'
  | 'borderColor'
  | 'color'
  | 'tabs'
> & { onClose(): void };

export const ValuePreviewHeader = ({ onClose, ...tabProps }: ValuePreviewHeaderProps) => {
  const t = useI18nStore((state) => state.t);

  return (
    <div
      className={styles.header}
      style={{ backgroundColor: tabProps.backgroundColorBar, borderColor: tabProps.borderColor }}
    >
      <TabBar {...tabProps} />
      <Button
        title={t('tooltip.closeValuePreview')}
        backgroundColor={tabProps.backgroundColor}
        color={tabProps.color}
        onClick={onClose}
        width="auto"
        icon={() => <IconMdiClose width={16} />}
      />
    </div>
  );
};
