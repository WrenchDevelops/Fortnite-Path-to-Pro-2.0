import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { clsx } from 'clsx';
import { User } from 'lucide-react';
import { Button } from './Button';

type NavigationBarProps = ComponentPropsWithoutRef<'nav'> & {
  'aria-label': string;
  orientation?: 'horizontal' | 'vertical';
  brand?: ReactNode;
  actions?: ReactNode;
};

export function NavigationBar({
  orientation = 'horizontal', brand, actions, children, className, ...props
}: NavigationBarProps) {
  return (
    <nav {...props} className={clsx('ui-nav-bar', `ui-nav-bar--${orientation}`, className)}>
      {brand}
      <div className="ui-nav-bar__items">{children}</div>
      {actions && <div className="ui-nav-bar__actions">{actions}</div>}
    </nav>
  );
}

export function NavBrand({ mark, children }: { mark?: ReactNode; children: ReactNode }) {
  return (
    <div className="ui-nav-brand">
      {mark && <span className="ui-nav-brand__mark" aria-hidden="true">{mark}</span>}
      {children}
    </div>
  );
}

export function NavDivider() {
  return <span className="ui-nav-divider" aria-hidden="true" />;
}

type NavAccountProps = ComponentPropsWithoutRef<'button'> & {
  label: string;
  iconOnly?: boolean;
  avatar?: ReactNode;
};

export function NavAccount({ label, iconOnly, avatar, className, ...props }: NavAccountProps) {
  return (
    <Button
      {...props}
      className={clsx('ui-nav-account', iconOnly && 'ui-nav-account--icon-only', className)}
      variant="ghost"
      size="small"
      aria-label={iconOnly ? label : props['aria-label']}
      leadingIcon={<span className="ui-nav-account__avatar">{avatar ?? <User className="icon icon--small" />}</span>}
    >
      {!iconOnly && label}
    </Button>
  );
}
