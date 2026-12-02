# Path to Pro design foundation

Open `/design-system` at [the local development server](http://127.0.0.1:5173/design-system) after running `npm run dev`. The TypeScript Next.js App Router serves the toolkit in development. Toolkit URLs return 404 in production.

The shared values live in [tokens.css](src/styles/tokens.css), with base styles in [globals.css](src/styles/globals.css) and reusable component styles in [components.css](src/styles/components.css). The [Metafy audit](research/metafy-audit/METAFY-AUDIT.md) and its computed data document the measurements behind this foundation.

## Foundation

| Area | Path to Pro specification | Provenance |
| --- | --- | --- |
| Surfaces | `#07070A` desktop background, `#0E0E11` content canvas, `#14141A` raised toolkit card, `#1E1E27` field and control, `#282834` selected state and structural borders. | Live canvas, panel, control, and selected samples. The audit also found the low surface as a resolved CSS variable. |
| Text and action | White primary, `#C0C0D1` secondary, `#9494A8` muted and placeholder, `#FCD23E` primary action with `#0E0E11` text. Hover and press use `#FDE48B`. | Measured in nav, forms, and the public empty cart. |
| Type | Sora Variable headings and Inter Variable text and controls. Display 48/52.8 px, compact display 40/44 px, mobile display 24/33 px. Page heading 32/40 px, section 24/33 px, small heading 20/28 px, body 16/24 px, button 14/20 px. Headings, controls and navigation use 600 weight. | Sizes, line heights and weights based on the public samples. Sora and Inter are the existing OFL-licensed Path to Pro families. |
| Geometry | 4 px spacing base. 8 px buttons and fields, 12 px cards and panels, 6 px checkbox and fully rounded switch and badge. Standard borders are 1 px. | Audited spacing and control geometry. Native choice controls keep their existing size and shape where there was no direct public sample. |
| Motion | Fields and navigation use 150 ms with `cubic-bezier(0.4, 0, 0.2, 1)`. Buttons use 200 ms with `cubic-bezier(0.76, 0, 0.24, 1)` on visual properties. Reduced motion removes these transitions. | Live computed timings. |
| Iconography | Lucide at 16, 20, or 24 px with a 2 px stroke. Standard navigation icons are 24 px. Decorative icons are hidden from assistive technology. | Live SVG size and stroke. Path to Pro retains its own ISC-licensed icon library. |

## Components

- **Buttons** use the existing primary, secondary, outline, ghost, destructive, and icon-only variants. Button sizes are 36, 40, and 48 px. On coarse pointers, small and medium buttons have a 44 px minimum. Disabled controls use slate with muted text, based on the public disabled review filters. Disabled ghost buttons keep a transparent surface. Icon-only controls need a descriptive name, and loading keeps focus while preventing repeat activation.
- **Form controls** keep visible labels, native semantics, and field-level error descriptions. Standard single-line inputs, password, search, and select are 46 px high with 16 px horizontal padding. The textarea keeps vertical resize. Interactive boundaries use the stronger Path to Pro control-border token. Filled fields retain the default surface and show their value in primary text. Keyboard focus uses a visible 2 px `#5F5DFE` outline. Fields add a 3 px translucent ring and retain the error border when invalid.
- **Navigation** uses a 286 px desktop allocation with a 16 px inset and a 254 px rail, 48 px rows, 12 px item padding, a 24 px icon-to-label gap, 8 px radius, and 16/24 px Inter labels. The compact desktop rail is 56 px wide, with 48 px navigation targets. Active items use `aria-current="page"` and white on `#282834`. Search-style hover and press use `#1E1E27`. The reference links live below one divider. Below 1024 px, the shell uses a 64 px bottom bar with 48 px controls plus safe-area clearance. The full page picker is keyboard-operable and dismisses with Escape. The violet focus outline also applies to navigation.
- **Main viewport** uses a 24 px radius on the shared page frame and settings content panel.
- **Utility drawers** share one product-wide layout: opening cart, chat, or notifications condenses the current page to the available space. Product pages use the shared shell and its `main` size container; fixed scrolling panels use `app-page-frame` so they inherit the same drawer offsets. Page layouts must reflow at their available width. Settings hides its entire navigation, including compact category and section controls, while a drawer is open, and restores it on close. On compact screens the drawer occupies the available panel area.
- **Cards and badges** are passive. The card groups related content and a badge uses a short text label to communicate status. Put interactive actions inside a card as separate controls.
- **Login, onboarding and shopping specimens** retain the original Path to Pro sunflower art, copy, and local demo interactions. Login and onboarding use panels up to 960 px wide and stack below 1280 px. The login preview lists Google, Discord, X, and Twitch as text-labeled buttons with local feedback. The empty shopping specimen uses the 560 px panel and places the artwork above the empty-state copy.

Sora, Inter, Lucide, the sunflower, and the Path to Pro navigation labels define the toolkit identity. The audited violet focus value is shared across controls, including navigation. Form boundaries are intentionally stronger than the live reference to preserve contrast. Existing art and text labels determine the specimen arrangement and provider button widths.

## Intentional deviations from the Metafy audit

| Topic | Audit reference | Path to Pro choice | Why |
| --- | --- | --- | --- |
| Typography | Clash Display and Suisse Intl | Sora Variable and Inter Variable | Existing OFL-licensed brand fonts already approved for the product. Sizes, weights, and line heights match measured specimens. |
| Iconography | Inline product SVGs | Lucide at measured 16–24 px and 2 px stroke | Legally available ISC icon set kept across the product. |
| Form borders | Subtle `#282834` on live fields | `#6B6A7D` control border token | Audited contrast on dark controls; retains readable boundaries in the toolkit. |
| Rail keyboard focus | Browser `auto` 1 px dark outline | Shared `#5F5DFE` 2 px focus ring | Consistent, visible focus across forms and navigation on dark surfaces. |
| Auth providers | Six 48×48 icon buttons | Four text-labeled provider previews (Google, Discord, X, Twitch) | Brief-mandated provider list with accessible demo labels instead of copying proprietary glyphs. |
| Product scope | Passkey, Search overlay, Cart drawer, game grids | Not in the foundational toolkit | Toolkit limits reusable components; container specimens cover login, onboarding, and shopping only. |
| Disabled auth submit | Not sampled without credentials | Specimen uses disabled review-filter styling | Closest public disabled pattern when live auth controls stayed enabled. |

## Verification

Run `npm run check`, `npm test`, and `npm run build`. Review Chromium screenshots at 1920×1080, 1440×900, and 390×844. Check the 1024 px navigation breakpoint and verify pointer, keyboard, reduced-motion, disabled and error states.

Captured toolkit evidence lives in [`Screenshots/Design Toolkit Final/`](Screenshots/Design%20Toolkit%20Final/). Side-by-side crops sit next to Metafy audit references in the `compare-*` files. Measured Chromium output is in [`measurements.json`](Screenshots/Design%20Toolkit%20Final/measurements.json).

