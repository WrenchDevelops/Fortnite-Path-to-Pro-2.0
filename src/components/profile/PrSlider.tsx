'use client';

import { TriangleAlert } from 'lucide-react';
import { useId } from 'react';
import { Input } from '../ui/Input';
import { POWER_RANKING_INTEGRITY_WARNING, PR_MAX, formatPowerRanking, parsePowerRanking } from '../../lib/profile/options';
import './pr-slider.css';

type Props = {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  id?: string;
  className?: string;
  'aria-describedby'?: string;
};

function sanitizeDraft(raw: string) {
  const plus = raw.includes('+');
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return '';
  return plus ? `${digits}+` : digits;
}

export function PrSlider({ value, onChange, disabled = false, id, className, 'aria-describedby': describedBy }: Props) {
  const warningId = useId();
  const describedByIds = [warningId, describedBy].filter(Boolean).join(' ') || undefined;

  return (
    <div className={`pr-field${disabled ? ' is-disabled' : ''}`}>
      <Input
        id={id}
        className={['pr-field__input', className].filter(Boolean).join(' ')}
        label="Power ranking"
        name="powerRanking"
        inputMode="numeric"
        autoComplete="off"
        spellCheck={false}
        placeholder="e.g. 2,800"
        value={value}
        disabled={disabled}
        aria-describedby={describedByIds}
        onChange={(event) => onChange(sanitizeDraft(event.target.value))}
        onBlur={() => {
          if (!value.trim()) {
            onChange('');
            return;
          }
          const parsed = parsePowerRanking(value);
          if (parsed === null) return;
          onChange(formatPowerRanking(Math.min(PR_MAX, parsed)));
        }}
      />
      <p id={warningId} className="pr-integrity-warning" role="note">
        <TriangleAlert aria-hidden="true" />
        <span>{POWER_RANKING_INTEGRITY_WARNING}</span>
      </p>
    </div>
  );
}
