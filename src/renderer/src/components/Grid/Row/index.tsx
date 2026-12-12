import React from 'react';
import { classes } from '@renderer/styles/theme';
import styles from './styles.module.css';

export const Row = ({ children, className }: IRowProps) => {
  return <div className={classes(styles.row, className)}>{children}</div>;
};

export interface IRowProps {
  children?: React.ReactNode;
  className?: string;
}
