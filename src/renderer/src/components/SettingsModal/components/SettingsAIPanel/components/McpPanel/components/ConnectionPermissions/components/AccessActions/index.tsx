import React from 'react';
import { Button } from '@renderer/components/Button';
import { useThemeStore } from '@renderer/stores/Theme';
import { useI18nStore } from '@renderer/stores/I18n';
import { classes } from '@renderer/styles/theme';
import styles from './styles.module.css';

interface Props {
  label: string;
  className?: string;
  disabled: boolean;
  filtered?: boolean;
  tabIndex?: number;
  allAllowed: boolean;
  anyAllowed: boolean;
  onChange(allowed: boolean): void;
}

export const AccessActions = ({
  label,
  className,
  disabled,
  filtered,
  tabIndex,
  allAllowed,
  anyAllowed,
  onChange,
}: Props) => {
  const t = useI18nStore((state) => state.t);
  const color = useThemeStore((state) => state.activeTheme.modal.color);
  return (
    <div className={classes(styles.accessActions, className)} role="group" aria-label={label}>
      <Button
        width="auto"
        className={styles.accessAction}
        text
        tabIndex={tabIndex}
        color={color}
        disabled={disabled || allAllowed}
        onClick={() => onChange(true)}
      >
        {t(filtered ? 'settings.mcp.allowResults' : 'settings.mcp.allowAll')}
      </Button>
      <Button
        width="auto"
        className={styles.accessAction}
        text
        tabIndex={tabIndex}
        color={color}
        disabled={disabled || !anyAllowed}
        onClick={() => onChange(false)}
      >
        {t(filtered ? 'settings.mcp.blockResults' : 'settings.mcp.blockAll')}
      </Button>
    </div>
  );
};
