'use client';

import { Button, type ButtonProps } from 'antd';
import Link from 'next/link';
import type { AriaAttributes, ReactNode } from 'react';
import styles from './app-button.module.css';

type Appearance = 'primary' | 'secondary' | 'text' | 'danger' | 'bright' | 'inverse' | 'icon';
type CommonProps = AriaAttributes & {
  children?: ReactNode;
  className?: string | undefined;
  appearance?: Appearance;
  size?: 'large';
  fullWidth?: boolean;
  icon?: ReactNode;
  iconPlacement?: 'start' | 'end';
  title?: string;
};
type AppButtonProps = CommonProps & (
  | { href: string }
  | ({ href?: never } & Pick<ButtonProps, 'disabled' | 'htmlType' | 'loading' | 'onClick' | 'onKeyDown'>)
);

/** 统一操作按钮和导航 CTA 的尺寸，同时保留原生语义。 */
export function AppButton({
  children, className, appearance = 'secondary', size, fullWidth, icon, iconPlacement = 'start', ...control
}: AppButtonProps) {
  const root = {
    className: [styles.root, className].filter(Boolean).join(' '),
    'data-appearance': appearance,
    'data-size': size,
    'data-block': fullWidth || undefined,
  };
  if (control.href !== undefined) {
    const contents = <>
      {iconPlacement === 'start' && icon}
      <span>{children}</span>
      {iconPlacement === 'end' && icon}
    </>;
    if (control.href.startsWith('#')) return <a {...control} {...root}>{contents}</a>;
    return <Link {...control} {...root}>{contents}</Link>;
  }

  return <Button {...control} {...root} icon={icon} iconPlacement={iconPlacement} aria-busy={control.loading ? true : undefined}>{children}</Button>;
}
