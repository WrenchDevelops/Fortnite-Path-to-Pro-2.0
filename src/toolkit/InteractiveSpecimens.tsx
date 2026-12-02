'use client';

import { useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, Compass, Copy, NotebookPen, Search } from 'lucide-react';
import { Button } from '../components/ui/Button';
import type { ButtonSize, ButtonVariant } from '../components/ui/Button';
import { Checkbox, ToggleSwitch } from '../components/ui/Choice';
import { Input, PasswordInput, SearchInput } from '../components/ui/Input';
import { NavItem } from '../components/ui/NavItem';
import { NavigationBar, NavAccount, NavDivider } from '../components/ui/NavigationBar';
import { Select } from '../components/ui/Select';
import { Textarea } from '../components/ui/Textarea';
import { Section } from './Section';
import { ToolkitBrand } from './ToolkitShell';
import { useToolkitTokens } from './ToolkitTokens';
import { sizeTokens } from './shared';

const colorGroups = [
  { name: 'Surfaces', colors: [
    ['Page', 'background'], ['Content canvas', 'canvas'], ['Card', 'panel'],
    ['Field', 'input'], ['Control surface', 'surface'], ['Hover surface', 'hover'],
    ['Pressed surface', 'pressed'], ['Border', 'border'], ['Control border', 'border-control'], ['Border hover', 'border-hover'],
  ] },
  { name: 'Text', colors: [
    ['Primary text', 'primary'], ['Secondary text', 'secondary'], ['Muted text', 'muted'], ['On accent', 'on-accent'],
  ] },
  { name: 'Accent', colors: [
    ['Primary accent', 'accent'], ['Accent hover', 'accent-hover'], ['Accent pressed', 'accent-pressed'], ['Keyboard focus', 'focus'],
  ] },
  { name: 'Feedback', colors: [
    ['Disabled surface', 'disabled-surface'], ['Disabled text', 'disabled-text'], ['Success', 'success'],
    ['Warning', 'warning'], ['Error', 'error'],
  ] },
  { name: 'Navigation', prefix: 'nav', colors: [
    ['Nav background', 'background'], ['Nav text', 'text'], ['Selected text', 'text-selected'],
    ['Selected fill', 'selected'], ['Avatar', 'avatar-background'], ['Nav hover', 'hover'], ['Divider', 'divider'],
  ] },
  { name: 'Categories', prefix: 'category', colors: [
    ['Beginner', 'beginner'], ['Intermediate', 'intermediate'], ['Advanced', 'advanced'],
    ['Fighting', 'fighting'], ['Coaching', 'coaching'],
  ] },
];

const variants = [
  { value: 'primary', name: 'Primary', example: 'Start practice', trailing: ArrowRight },
  { value: 'secondary', name: 'Secondary', example: 'View details' },
  { value: 'outline', name: 'Outline', example: 'Add note' },
  { value: 'ghost', name: 'Ghost', example: 'Go back', leading: ArrowLeft },
  { value: 'destructive', name: 'Destructive', example: 'Clear notes' },
  { value: 'icon-only', name: 'Icon only', example: 'Search', leading: Search },
] as const satisfies ReadonlyArray<{
  value: ButtonVariant;
  name: string;
  example: string;
  leading?: typeof ArrowRight;
  trailing?: typeof ArrowRight;
}>;

const sizes = ['small', 'medium', 'large'] as const;

const states = ['Default', 'Hover', 'Pressed', 'Focus', 'Disabled', 'Loading'] as const;

export function Colors() {
  const { token } = useToolkitTokens();
  const [feedback, setFeedback] = useState({ key: '', message: '', copied: false });

  async function copy(value: string, key: string) {
    try {
      await navigator.clipboard.writeText(value);
      setFeedback({ key, message: `Copied ${value}`, copied: true });
    } catch {
      setFeedback({ key, message: 'Clipboard unavailable. Select the value to copy it manually.', copied: false });
    }
  }

  return (
    <Section id="colors" title="Colors" description="Select a HEX or RGB value to copy it.">
      <div className="kit-color-groups">
        {colorGroups.map(({ name, colors, prefix = 'color' }) => (
          <div className="kit-color-group" key={name}>
            <h2 className="type-label">{name}</h2>
            <ul className="kit-swatches">
              {colors.map(([label, key]) => {
                const tokenName = `${prefix}-${key}`;
                const hex = token(tokenName);
                const rgb = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)).join(', ');
                return (
                  <li className="kit-swatch" key={key}>
                    <div className="kit-swatch__color" style={{ backgroundColor: `var(--${tokenName})` }} />
                    <p className="kit-swatch__label type-label">{label}</p>
                    {[[hex, 'HEX'], [`rgb(${rgb})`, 'RGB']].map(([value, format]) => {
                      const copyKey = `${tokenName}-${format}`;
                      const visibleValue = format === 'RGB' ? rgb : value;
                      const Glyph = feedback.key === copyKey && feedback.copied ? Check : Copy;
                      return (
                        <button className="kit-copy" key={format} type="button"
                          aria-label={`Copy ${label} ${format}: ${visibleValue}`} onClick={() => void copy(value, copyKey)}>
                          {visibleValue}
                          <Glyph className="icon icon--small" aria-hidden="true" />
                        </button>
                      );
                    })}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <p className="kit-feedback type-caption" role="status">{feedback.message}</p>
    </Section>
  );
}

type Variant = (typeof variants)[number];

function SampleButton({ variant, size, state, onClick, busy }: {
  variant: Variant; size?: ButtonSize; state?: (typeof states)[number]; onClick?: () => void; busy?: boolean;
}) {
  const shared = {
    size,
    onClick,
    loading: busy || state === 'Loading',
    disabled: state === 'Disabled',
    'data-preview-state': state?.toLowerCase(),
  };
  if (variant.value === 'icon-only') {
    return <Button {...shared} variant="icon-only" aria-label={state ? `Search, ${state.toLowerCase()} example` : 'Search'}
      leadingIcon={<Search />} />;
  }
  const Leading = 'leading' in variant ? variant.leading : undefined;
  const Trailing = 'trailing' in variant ? variant.trailing : undefined;
  return (
    <Button {...shared} variant={variant.value}
      leadingIcon={Leading && <Leading />} trailingIcon={Trailing && <Trailing />}>
      {variant.example}
    </Button>
  );
}

export function Buttons() {
  const { pixels } = useToolkitTokens();
  const [selected, setSelected] = useState<ButtonVariant>('primary');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const activeVariant = variants.find(({ value }) => value === selected) ?? variants[0];

  function runPreview() {
    setBusy(true);
    setFeedback(`${activeVariant.name} button loading.`);
    timer.current = setTimeout(() => {
      setBusy(false);
      setFeedback(`${activeVariant.name} button finished loading.`);
    }, 1000);
  }

  return (
    <Section id="buttons" title="Buttons" description="Six variants in three sizes, with a closer look at each state.">
      <div className="kit-button-grid" role="group" aria-label="Button variants and sizes">
        {variants.map((variant) => (
          <div className="kit-button-row" key={variant.value}>
            <h2 className="type-label">{variant.name}</h2>
            {sizes.map((size, index) => (
              <div className="kit-button-cell" key={size} role="group" aria-label={`${variant.name}, ${size}`}>
                <p className="type-caption">
                  {size}{' '}
                  <span className={size === 'large' ? undefined : 'kit-size--fine'}>{pixels(sizeTokens[index])}</span>
                  {size !== 'large' && <span className="kit-size--coarse">{pixels('height-touch')}</span>}
                </p>
                <SampleButton variant={variant} size={size}
                  onClick={() => setFeedback(`${variant.name}, ${size}, activated.`)} />
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="kit-state-panel">
        <div className="kit-state-panel__heading">
          <div>
            <h2 className="type-small">Button states</h2>
            <p className="type-secondary">Activate Default to try loading. Tab to see keyboard focus.</p>
          </div>
          <Select className="kit-state-panel__picker" label="Variant" value={selected} onValueChange={(value) => {
              clearTimeout(timer.current);
              setBusy(false);
              setSelected(value as ButtonVariant);
            }}>
              {variants.map(({ name, value }) => <option key={value} value={value}>{name}</option>)}
          </Select>
        </div>
        <div className="kit-state-grid">
          {states.map((state) => (
            <div className="kit-state" key={state} role="group" aria-label={`${state} state`}>
              <span className="type-caption">{state}</span>
              <SampleButton variant={activeVariant} state={state}
                busy={state === 'Default' && busy}
                onClick={state === 'Default' ? runPreview : () => setFeedback(`${state} example activated.`)} />
            </div>
          ))}
        </div>
      </div>
      <p className="kit-feedback type-caption" role="status">{feedback}</p>
    </Section>
  );
}

export function FormControls() {
  const [state, setState] = useState('default');
  const disabled = state === 'disabled';
  const filled = state === 'filled' || disabled;
  const invalid = state === 'error';

  return (
    <Section id="form-controls" title="Form controls" description="Type, select, or press Tab to try the controls.">
      <Select className="kit-control-picker" label="Specimen state" value={state}
        onValueChange={(value) => setState(value)}>
        <option value="default">Default</option>
        <option value="filled">Filled</option>
        <option value="disabled">Disabled</option>
        <option value="error">Error</option>
      </Select>
      <div className="kit-control-grid" key={state}>
        <Input label="Text input" placeholder="Enter a name" defaultValue={filled ? 'Sample name' : ''}
          disabled={disabled} error={invalid ? 'Enter a name.' : undefined} />
        <PasswordInput label="Password input" placeholder="Enter a password" defaultValue={filled ? 'SamplePass123' : invalid ? 'demo' : ''}
          autoComplete="off" disabled={disabled} error={invalid ? 'Use at least eight characters.' : undefined} />
        <SearchInput label="Search input" placeholder="Search by keyword" defaultValue={filled ? 'Example' : invalid ? 'A' : ''}
          disabled={disabled} error={invalid ? 'Enter at least two characters.' : undefined} />
        <Select label="Dropdown" defaultValue={filled ? 'medium' : ''}
          disabled={disabled} error={invalid ? 'Choose a size.' : undefined}>
          <option value="" disabled>Choose a size</option>
          <option value="small">Small</option>
          <option value="medium">Medium</option>
          <option value="large">Large</option>
        </Select>
        <Textarea className="kit-control-wide" label="Textarea" placeholder="Write a short note"
          defaultValue={filled ? 'Add any details that are useful for the next review.' : ''}
          disabled={disabled} error={invalid ? 'Write a short note.' : undefined} />
        <div className="kit-choice-example">
          <h2 className="type-label">Checkbox</h2>
          <Checkbox label="Include in summary" defaultChecked={filled}
            disabled={disabled} error={invalid ? 'Select this option to continue.' : undefined} />
        </div>
        <div className="kit-choice-example">
          <h2 className="type-label">Toggle switch</h2>
          <ToggleSwitch label="Enable reminders" defaultChecked={filled}
            disabled={disabled} error={invalid ? 'Enable reminders to continue.' : undefined} />
        </div>
      </div>
    </Section>
  );
}

const navLinks = [
  { label: 'Overview', Icon: Compass, disabled: false },
  { label: 'Library', Icon: BookOpen, disabled: false },
  { label: 'Notes', Icon: NotebookPen, disabled: true },
];

function NavigationSpecimen({ orientation }: { orientation: 'horizontal' | 'vertical' }) {
  const horizontal = orientation === 'horizontal';
  const label = horizontal ? 'Horizontal' : 'Vertical';
  const [current, setCurrent] = useState(horizontal ? 'Overview' : 'Library');
  const [feedback, setFeedback] = useState('');

  function selectItem(event: MouseEvent<HTMLAnchorElement>, item: string) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setCurrent(item);
    setFeedback(`${item} selected.`);
  }

  const searchProps = {
    href: '#navigation',
    icon: <Search />,
    'aria-current': current === 'Search' ? 'page' as const : undefined,
    onClick: (event: MouseEvent<HTMLAnchorElement>) => selectItem(event, 'Search'),
  };

  return (
    <div className={horizontal ? 'kit-nav-horizontal' : 'kit-nav-vertical'}>
      <h2 className="type-label kit-nav-label">{label}</h2>
      <NavigationBar aria-label={`${label} navigation specimen`} orientation={orientation}
        brand={<ToolkitBrand />}
        actions={
          <>
            <NavDivider />
            {horizontal
              ? <NavItem {...searchProps} iconOnly aria-label="Search" title="Search" />
              : <NavItem {...searchProps}>Search</NavItem>}
            <NavAccount label="Account" iconOnly={horizontal} title={horizontal ? 'Account' : undefined}
              onClick={() => setFeedback('Account button activated.')} />
          </>
        }
      >
        {navLinks.map(({ label: item, Icon, disabled }) => (
          <NavItem key={item} href="#navigation" icon={<Icon />} disabled={disabled}
            aria-current={current === item ? 'page' : undefined}
            onClick={(event) => selectItem(event, item)}>
            {item}
          </NavItem>
        ))}
      </NavigationBar>
      <p className="kit-feedback type-caption" role="status">{feedback}</p>
    </div>
  );
}

export function Navigation() {
  return (
    <Section id="navigation" title="Navigation" description="Select an item to preview its current state. Use Tab to see keyboard focus.">
      <div className="kit-nav-specimens">
        <NavigationSpecimen orientation="horizontal" />
        <NavigationSpecimen orientation="vertical" />
      </div>
    </Section>
  );
}
