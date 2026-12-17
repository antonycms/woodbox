import React from 'react';
import { useThemeStore } from '@renderer/stores/Theme';
import styles from './styles.module.css';

export interface IContainerAppProps {
  children?: React.ReactNode;
}

export const ContainerApp = ({ children }: IContainerAppProps) => {
  const accentColor = useThemeStore((state) => state.activeTheme.modal.saveButtonBackgroundColor);
  const buttonHoverBackground = useThemeStore(
    (state) => state.activeTheme.button.hoverBackgroundColor,
  );

  React.useLayoutEffect(() => {
    const { style } = document.documentElement;
    style.setProperty('--checkbox-accent-color', accentColor);
    style.setProperty('--button-hover-background-color', buttonHoverBackground ?? '');
    return () => {
      style.removeProperty('--checkbox-accent-color');
      style.removeProperty('--button-hover-background-color');
    };
  }, [accentColor, buttonHoverBackground]);

  return <div className={styles.container}>{children}</div>;
};
