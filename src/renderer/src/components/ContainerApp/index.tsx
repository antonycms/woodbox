import React from 'react';
import { useThemeStore } from '@renderer/stores/Theme';
import styles from './styles.module.css';

export interface IContainerAppProps {
  children?: React.ReactNode;
}

export const ContainerApp = ({ children }: IContainerAppProps) => {
  const accentColor = useThemeStore((state) => state.activeTheme.modal.saveButtonBackgroundColor);

  React.useLayoutEffect(() => {
    const { style } = document.documentElement;
    style.setProperty('--checkbox-accent-color', accentColor);
    return () => {
      style.removeProperty('--checkbox-accent-color');
    };
  }, [accentColor]);

  return <div className={styles.container}>{children}</div>;
};
