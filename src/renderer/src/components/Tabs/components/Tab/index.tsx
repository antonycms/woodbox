import { useI18nStore } from '@renderer/stores/I18n';
import React from 'react';
import { classes, toCssProperties } from '@renderer/styles/theme';
import { Text } from '@renderer/components/Text';
import styles from '@renderer/components/Tabs/styles.module.css';

import IconMdiClose from '~icons/mdi/close';

const Tab = (props: ITabProps) => {
  const t = useI18nStore((state) => state.t);
  const {
    tabId,
    groupId,
    active,
    title,
    subtitle,
    isDraging,
    onDragStart,
    onDragEnter,
    onDragEnd,
    onClick,
    onRemove,
    unsaved,
    draggable,
    allowClose,
    height,
    vertical,
    dragTarget,
    color,
    ascentColor,
    backgroundColor,
    groupColor,
    onContextMenu,
    icon: Icon,
    titleIcon,
  } = props;

  const stylesVar = toCssProperties({
    color,
    ascentColor,
    backgroundColor,
    tabGroupColor: groupColor,
  });

  return (
    <div
      className={classes(
        styles.tab,
        active && styles.active,
        groupId && styles.grouped,
        vertical && styles.vertical,
        dragTarget && styles.tabIsDragging,
      )}
      data-tab-id={tabId}
      data-tab-group-id={groupId}
      style={{ ...stylesVar, height } as React.CSSProperties}
      onClick={onClick}
      onContextMenu={onContextMenu}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnter={onDragEnter}
      onDragEnd={onDragEnd}
      title={[title, subtitle, unsaved ? t('common.modified') : undefined].filter(Boolean).join(' - ')}
    >
      {!!Icon && <Icon />}
      <div className={classes(styles.ignoreTabDrag, styles.tabLabel, allowClose && styles.closable, titleIcon && styles.withTitleIcon)}>
        {titleIcon && <span className={styles.titleIcon}>{titleIcon}</span>}
        <Text userSelect={false} color={active ? ascentColor : color} className={styles.title}>
          {title}
        </Text>

        {!!subtitle && (
          <Text userSelect={false} small color={color} className={styles.subtitle}>
            {subtitle}
          </Text>
        )}
      </div>

      {!!allowClose && (
        <button
          title={t('common.close')}
          className={classes(
            styles.tabCloseBtn,
            unsaved && styles.unsaved,
            isDraging && styles.ignoreTabDrag,
          )}
          onClick={(e) => {
            e.stopPropagation();
            onRemove?.(e);
          }}
        >
          <IconMdiClose
            className={styles.ignoreTabDrag}
            color={active ? ascentColor : color}
            width={14}
            height={14}
          />
        </button>
      )}
    </div>
  );
};

export default Tab;

export interface ITabProps {
  tabId?: string;
  groupId?: string;
  unsaved?: boolean;
  title: string;
  subtitle?: string;
  isDraging?: boolean;
  draggable?: 'true' | 'false';
  allowClose?: boolean;
  onDragEnter?: React.DragEventHandler<HTMLDivElement>;
  onDragEnd?: React.DragEventHandler<HTMLDivElement>;
  onDragStart?: React.DragEventHandler<HTMLDivElement>;
  onClick?: React.MouseEventHandler<HTMLDivElement>;
  onRemove?: React.MouseEventHandler<HTMLButtonElement>;
  children?: React.ReactNode;
  height?: string;
  vertical?: boolean;
  dragTarget?: boolean;
  icon?(): React.ReactElement;
  titleIcon?: React.ReactNode;
  active?: boolean;
  color: string;
  ascentColor: string;
  backgroundColor: string;
  groupColor?: string;
  onContextMenu?: (event: React.MouseEvent<HTMLDivElement, MouseEvent>) => void;
}

export type TabComponent = (props: ITabProps) => React.ReactElement;
