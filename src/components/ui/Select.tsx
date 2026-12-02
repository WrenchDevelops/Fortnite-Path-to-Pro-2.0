'use client';

import { Children, isValidElement, useState, type ReactElement, type ReactNode } from 'react';
import { Select as RadixSelect } from 'radix-ui';
import { Check, ChevronDown } from 'lucide-react';
import { Field } from './Field';

type OptionProps = { value?: string; disabled?: boolean; children?: ReactNode };
type SelectProps = {
  id?: string;
  label: string;
  className?: string;
  error?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  name?: string;
  children: ReactNode;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean | 'true' | 'false';
};
const EMPTY = '__path_to_pro_empty__';
const encode = (value: string) => value === '' ? EMPTY : value;

export function Select({ id, label, error, className, value, defaultValue, onValueChange, disabled, name, children, ...attributes }: SelectProps) {
  const [internalValue, setInternalValue] = useState(defaultValue ?? '');
  const selected = value ?? internalValue;
  const options = Children.toArray(children).filter((child): child is ReactElement<OptionProps> => isValidElement(child) && child.type === 'option');
  return <Field id={id} label={label} error={error} className={className} {...attributes}>
    {(control) => <RadixSelect.Root value={encode(selected)} onValueChange={next => { const decoded = next === EMPTY ? '' : next; if (value === undefined) setInternalValue(decoded); onValueChange?.(decoded); }} disabled={disabled}>
      {name && <input type="hidden" name={name} value={selected} disabled={disabled} />}
      <RadixSelect.Trigger {...control} className="ui-field__input ui-select__trigger">
        <RadixSelect.Value />
        <RadixSelect.Icon className="ui-select__chevron"><ChevronDown className="icon icon--small" aria-hidden="true" /></RadixSelect.Icon>
      </RadixSelect.Trigger>
      <RadixSelect.Portal>
        <RadixSelect.Content className="ui-select__content" position="popper" sideOffset={6} collisionPadding={12}>
          <RadixSelect.Viewport className="ui-select__viewport">
            {options.map((option, index) => {
              const optionValue = option.props.value ?? String(option.props.children ?? '');
              return <RadixSelect.Item key={option.key ?? index} value={encode(optionValue)} disabled={option.props.disabled} className="ui-select__item">
                <RadixSelect.ItemText>{option.props.children}</RadixSelect.ItemText>
                <RadixSelect.ItemIndicator className="ui-select__indicator"><Check size={16} aria-hidden="true" /></RadixSelect.ItemIndicator>
              </RadixSelect.Item>;
            })}
          </RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>}
  </Field>;
}

