import React from 'react';
import { Column, IGridSystem } from '@renderer/components/Grid';
import { Label } from '@renderer/components/Label';
import { generateHash } from '@shared/utils/string';
import { classes } from '@renderer/styles/theme';
import styles from './styles.module.css';

interface ICheckboxProps extends IGridSystem {
  id?: string;
  label?: string;
  labelPosition?: 'before' | 'after';
  className?: string;
  tabIndex?: number;
  required?: boolean;
  checked?: boolean;
  disabled?: boolean;
  title?: string;
  onChecked?(checked: boolean): void;
  backgroundColor?: string;
  color?: string;
  labelColor?: string;
}

export const Checkbox = (props: ICheckboxProps) => {
  const {
    label,
    labelPosition = 'before',
    className,
    tabIndex,
    required,
    checked,
    disabled,
    title,
    onChecked,
    backgroundColor,
    color,
    labelColor,
    id: externalId,
    ...gridSystem
  } = props;

  const id = React.useMemo(() => externalId || generateHash(), [externalId]);

  const handleChecked = React.useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => onChecked?.(event.target.checked),
    [onChecked],
  );

  const labelElement = label && (
    <Label htmlFor={id} color={labelColor} title={labelPosition === 'after' ? title : undefined}>
      {label}
    </Label>
  );

  return (
    <Column {...gridSystem}>
      <div className={classes(styles.container, required && styles.isRequired, className)}>
        {labelPosition === 'before' && labelElement}
        <input
          id={id}
          title={title}
          tabIndex={tabIndex}
          style={{ backgroundColor, color }}
          checked={checked}
          disabled={disabled}
          type="checkbox"
          onChange={handleChecked}
        />
        {labelPosition === 'after' && labelElement}
      </div>
    </Column>
  );
};
