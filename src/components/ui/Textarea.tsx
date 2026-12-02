import { forwardRef } from 'react';
import type { ComponentPropsWithoutRef } from 'react';
import { Field } from './Field';

type TextareaProps = ComponentPropsWithoutRef<'textarea'> & { label: string; error?: string };

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea({ id, label, error, className, ...props }, ref) {
  return (
    <Field id={id} label={label} error={error} className={className}
      aria-describedby={props['aria-describedby']} aria-invalid={props['aria-invalid']}>
      {(control) => <textarea ref={ref} rows={3} placeholder=" " {...props} {...control} className="ui-field__input" />}
    </Field>
  );
});
