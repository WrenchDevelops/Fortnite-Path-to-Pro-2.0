import {
  ArrowDown, ArrowLeft, ArrowRight, Check, Compass, Layers3, Lock, MousePointer2, Palette,
  LayoutTemplate, PanelLeft, Play, Ruler, Search, Settings, Shapes, SlidersHorizontal, Type, User, X,
} from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Buttons, Colors, FormControls, Navigation } from './InteractiveSpecimens';
import { LegacyToolkitHash } from './LegacyToolkitHash';
import { Section } from './Section';
import { ContainerSpecimens } from './ContainerSpecimens';
import { ToolkitOverview, ToolkitShell } from './ToolkitShell';
import { TokenValues, ToolkitTokens } from './ToolkitTokens';
import { readToolkitTokens } from './read-toolkit-tokens';
import { sizeTokens, toolkitPath, toolkitRoot } from './shared';

const typeSamples = [
  ['Display', 'display', 'display', 'Train to win.'],
  ['Page heading', 'page', 'page', 'Training library'],
  ['Section heading', 'section', 'section', 'Movement fundamentals'],
  ['Small heading', 'small', 'small', 'Peeking with cover'],
  ['Body', 'body', 'body', 'Review one decision from your last match.'],
  ['Secondary body', 'secondary', 'secondary', 'Start with the moments you can control.'],
  ['Label', 'meta', 'label', 'Practice notes'],
  ['Caption', 'caption', 'caption', 'Updated after each review'],
  ['Link', 'body', 'link', 'See button styles'],
  ['Button text', 'secondary', 'button', 'Save changes'],
] as const;

const icons = [
  ['Navigate', Compass], ['Search', Search], ['Settings', Settings], ['Profile', User],
  ['Play', Play], ['Back', ArrowLeft], ['Next', ArrowRight], ['Expand', ArrowDown],
  ['Lock', Lock], ['Check', Check], ['Close', X],
] as const;

function Typography() {
  return (
    <Section id="typography" title="Typography" description="Sora for headings. Inter for body text and controls.">
      <ul className="kit-type-list">
        {typeSamples.map(([label, size, style, sample]) => (
          <li className="kit-type-row" key={label}>
            <div className="kit-type-row__label">
              <span className="type-label">{label}</span>
              <span className="type-caption"><TokenValues names={[`type-${size}`]} pixels /></span>
            </div>
            {style === 'link' ? (
              <a className="type-link" href={toolkitPath('buttons')}>{sample}</a>
            ) : (
              <span className={`type-${style}`}>{sample}</span>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Icons() {
  return (
    <Section id="icons" title="Icons" description="Lucide outlines with a consistent stroke and text alignment.">
      <ul className="kit-icons" aria-label="Common icons">
        {icons.map(([name, Glyph]) => (
          <li key={name}><Glyph className="icon" aria-hidden="true" /><span className="type-caption">{name}</span></li>
        ))}
      </ul>
      <dl className="kit-measure-list">
        <div><dt>Sizes</dt><dd><TokenValues names={['size-icon-small', 'size-icon', 'size-icon-large']} pixels /></dd></div>
        <div><dt>Stroke</dt><dd><TokenValues names={['stroke-icon']} /></dd></div>
        <div><dt>Muted to default</dt><dd className="kit-icon-tones">
          <Search className="icon icon--muted" aria-hidden="true" /><ArrowRight className="icon icon--small" aria-hidden="true" />
          <Search className="icon" aria-hidden="true" />
        </dd></div>
        <div><dt>Icon button height and width</dt><dd><TokenValues names={sizeTokens} pixels /></dd></div>
      </dl>
    </Section>
  );
}

function Geometry() {
  return (
    <Section id="geometry" title="Spacing and geometry" description="Shared values for layout, component shape, and motion.">
      <div className="kit-geometry">
        <h2 className="type-label">Spacing scale</h2>
        <ul className="kit-space">
          {Array.from({ length: 8 }, (_, index) => {
            const key = `space-${index + 1}`;
            return (
              <li key={key}><span className="kit-space__bar" style={{ inlineSize: `var(--${key})` }} />
                <span className="type-caption"><TokenValues names={[key]} pixels /></span></li>
            );
          })}
        </ul>
        <dl className="kit-measure-list">
          <div><dt>Small / button / input radius</dt><dd><TokenValues names={['radius-small', 'radius-button', 'radius-input']} pixels /></dd></div>
          <div><dt>Card radius</dt><dd><TokenValues names={['radius-card']} pixels /></dd></div>
          <div><dt>Panel radius</dt><dd><TokenValues names={['radius-panel']} pixels /></dd></div>
          <div><dt>Border / focus ring</dt><dd><TokenValues names={['border-width', 'width-focus']} pixels /></dd></div>
          <div><dt>Button heights</dt><dd><TokenValues names={sizeTokens} pixels /></dd></div>
          <div><dt>Field height</dt><dd><TokenValues names={['height-input']} pixels /></dd></div>
          <div><dt>Nav item height / radius</dt><dd><TokenValues names={['nav-item-height', 'nav-item-radius']} pixels /></dd></div>
          <div><dt>Interaction / panel</dt><dd><TokenValues names={['time-hover']} /> / <TokenValues names={['time-panel']} /></dd></div>
          <div><dt>Interaction easing</dt><dd><TokenValues names={['ease-interaction']} /></dd></div>
        </dl>
      </div>
    </Section>
  );
}

function CardAndBadge() {
  return (
    <Section id="card-and-badge" title="Card and badge" description="A surface for grouping content and labels for showing status.">
      <div className="kit-display-grid">
        <Card>
          <h2 className="type-small">Basic card</h2>
          <p className="type-secondary">A quiet container for a heading and related content.</p>
        </Card>
        <div className="kit-badge-example">
          <h2 className="type-label">Badge variants</h2>
          <div className="kit-badge-list">
            <Badge>Draft</Badge>
            <Badge variant="outline">Optional</Badge>
            <Badge variant="accent">Featured</Badge>
            <Badge variant="error">Needs attention</Badge>
          </div>
        </div>
      </div>
    </Section>
  );
}

const toolkitGroups = [
  {
    label: 'Foundations',
    pages: [
      { slug: 'colors', label: 'Colors', Icon: Palette, description: 'Approved palette and copyable values.', Page: Colors },
      { slug: 'typography', label: 'Typography', Icon: Type, description: 'Sora headings and Inter text styles.', Page: Typography },
      { slug: 'icons', label: 'Icons', Icon: Shapes, description: 'Lucide sizes, stroke, and alignment.', Page: Icons },
      { slug: 'geometry', label: 'Spacing and geometry', navigationLabel: 'Spacing', Icon: Ruler, description: 'Spacing, radii, and motion tokens.', Page: Geometry },
    ],
  },
  {
    label: 'Components',
    pages: [
      { slug: 'buttons', label: 'Buttons', Icon: MousePointer2, description: 'Variants, sizes, and interactive states.', Page: Buttons },
      { slug: 'form-controls', label: 'Form controls', Icon: SlidersHorizontal, description: 'Fields, selection, and validation states.', Page: FormControls },
      { slug: 'card-and-badge', label: 'Card and badge', Icon: Layers3, description: 'Content surfaces and status labels.', Page: CardAndBadge },
      { slug: 'containers', label: 'Containers', Icon: LayoutTemplate, description: 'Login, onboarding, and shopping previews.', Page: ContainerSpecimens },
      { slug: 'navigation', label: 'Navigation', Icon: PanelLeft, description: 'Horizontal and vertical specimens.', Page: Navigation },
    ],
  },
];

const toolkitPages = toolkitGroups.flatMap(({ pages }) => pages);

export function toolkitTitle(current: string) {
  return toolkitPages.find(({ slug }) => slug === current)?.label ?? (current ? 'Page not found' : 'Design toolkit');
}

export async function DesignKit({ current }: { current: string }) {
  const CurrentPage = toolkitPages.find(({ slug }) => slug === current)?.Page;

  const tokens = await readToolkitTokens();

  return (
    <ToolkitShell groups={toolkitGroups} current={current}>
      <ToolkitTokens initial={tokens}>
        {CurrentPage ? <CurrentPage /> : current === '' ? (
          <>
            <LegacyToolkitHash sections={toolkitPages.map(({ slug }) => slug)} />
            <ToolkitOverview groups={toolkitGroups} />
          </>
        ) : (
          <>
            <header className="kit-header">
              <h1 className="type-display">Page not found</h1>
              <p className="type-body">Find the available pages in the toolkit overview.</p>
            </header>
            <Button href={toolkitRoot}>Back to overview</Button>
          </>
        )}
      </ToolkitTokens>
    </ToolkitShell>
  );
}
