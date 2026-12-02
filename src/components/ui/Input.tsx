import { useState } from 'react';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { Eye, EyeOff, Search } from 'lucide-react';
import { Button } from './Button';
import { Field } from './Field';

type InputProps = ComponentPropsWithoutRef<'input'> & {
  label: string;
  icon?: ReactNode;
  error?: string;
};

export function Input({ id, label, icon, error, className, ...props }: InputProps) {
  return (
    <Field id={id} label={label} leading={icon} error={error} className={className}
      aria-describedby={props['aria-describedby']} aria-invalid={props['aria-invalid']}>
      {(control) => <input type="text" placeholder=" " {...props} {...control} className="ui-field__input" />}
    </Field>
  );
}

export function PasswordInput({
  id, label, icon, error, className, disabled, maskedIcon, revealedIcon, ...props
}: Omit<InputProps, 'type'> & { maskedIcon?: ReactNode; revealedIcon?: ReactNode }) {
  const [revealed, setRevealed] = useState(false);
  const visible = revealed && !disabled;

  return (
    <Field id={id} label={label} leading={icon} error={error} className={className}
      aria-describedby={props['aria-describedby']} aria-invalid={props['aria-invalid']}
      action={
        <Button className="ui-field__action" variant="icon-only" size="small" disabled={disabled}
          aria-label={visible ? 'Hide password' : 'Show password'}
          leadingIcon={
            <span key={visible ? 'visible' : 'hidden'} className="ui-reveal-icon">
              {visible ? (revealedIcon ?? <EyeOff />) : (maskedIcon ?? <Eye />)}
            </span>
          }
          onClick={() => setRevealed(!visible)} />
      }>
      {(control) => <input placeholder=" " {...props} {...control} disabled={disabled}
        type={visible ? 'text' : 'password'} className="ui-field__input ui-field__input--password" />}
    </Field>
  );
}

export function SearchInput(props: Omit<InputProps, 'type' | 'icon'>) {
  return <Input {...props} type="search" icon={<Search className="icon icon--small" />} />;
}
