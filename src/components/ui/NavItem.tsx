import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { clsx } from 'clsx';

type NavItemProps = Omit<ComponentPropsWithoutRef<'a'>, 'aria-disabled'> & {
  href: string;
  disabled?: boolean;
} & (
  | { iconOnly?: false; icon?: ReactNode }
  | { iconOnly: true; icon: ReactNode; 'aria-label': string }
);

export function NavItem({ icon, iconOnly, disabled, className, children, href, onClick, ...props }: NavItemProps) {
  return (
    <a
      {...props}
      className={clsx('ui-nav-item', iconOnly && 'ui-nav-item--icon-only', className)}
      href={disabled ? undefined : href}
      role={disabled ? 'link' : props.role}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : props.tabIndex}
      onClick={disabled ? undefined : onClick}
    >
      {icon && <span className="ui-nav-item__icon" aria-hidden="true">{icon}</span>}
      {!iconOnly && children}
    </a>
  );
}
