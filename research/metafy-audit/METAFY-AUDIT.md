# Metafy public product design audit

**Observed November 25, 2026** · Signed-out Playwright Chromium · Public pages only

Metafy uses stepped dark surfaces to distinguish the canvas, panels, controls, and selections. Gold marks priority actions, while violet marks keyboard focus in the sampled form controls. The responsive layout makes two separate changes: Discovery moves its navigation to the bottom below 1024 CSS px, and login moves from a split card to a stacked form below 1280 CSS px.

## Evidence and method

- **Measured** values come from Chromium `getComputedStyle()`, `getBoundingClientRect()`, `::placeholder`, and publicly resolved CSS custom properties. The JSON preserves placement, individual border widths, spacing, shadows, transition easing, and element state flags. Chromium’s font inspection reports the font used for sampled glyphs where available.
- **Documented** values come from Metafy’s published marketing brand guidelines. They are labeled separately from measurements of the current product.
- **Estimated** values come from the reference screenshots supplied with the brief. The comparison below marks which estimates were verified in the public product.
- Captures used **1440×900**, **1920×1080**, and **390×844** CSS px at device scale factor 1. The 390 px run emulated touch. Captures waited for the font set and attempted to decode in-viewport images. Discovery and Search were revisited after hydration. Scrollable pages were traversed to give lazy content a chance to load. Desktop pages that keep scrolling inside the shell were captured as a scroll stitch with the initial viewport at the top and continuation of the content pane below. Component screenshots are viewport views or labelled crops.
- Public controls were inspected with pointer input and keyboard Tab. Pressed states were sampled while the pointer was held, then released outside the control. Search received one public query. No OAuth button was activated, no credentials were entered, and no cart or checkout data was changed. The audit includes screenshots as visual evidence.

## Public surfaces covered

| Surface | Official public entry point | Scope observed |
| --- | --- | --- |
| Discovery and navigation | [Discovery](https://metafy.gg/discover) | Hero, game links, header auth links, desktop rail, compact bottom navigation |
| Login and signup | [Login](https://metafy.gg/auth/account/login?redirect=%2Fdiscover), [Signup](https://metafy.gg/auth/account/create?redirect=%2Fdiscover) | Split layout, mobile form, providers, passkey, email and password, submit and visible states |
| Search and empty cart | [Discovery](https://metafy.gg/discover) | Search on open and with a query, filter chips, empty cart panel, typography, controls, and Escape behavior |
| Game discovery | [Fortnite Sessions](https://metafy.gg/fortnite/sessions), [Fortnite Guides](https://metafy.gg/fortnite/guides) | Game header, section navigation, and coaching/guide listings |
| Creator profile | [Coach Philip’s community](https://metafy.gg/@coach-philip) | Public title, local navigation, and join action |
| Guide and course-format product | [Public guide](https://metafy.gg/guides/view/how-to-actually-fight-in-fortnite-zrMNQyk3ic9), [Public masterclass](https://metafy.gg/guides/view/complete-masterclass-beginner-to-pro-rCvFuMfb8vX) | Public listing structure, included content, actions, and review filters. The masterclass uses the same public guide route family |

## Live palette and screenshot estimates

| Role | Screenshot estimate | Live corroboration |
| --- | --- | --- |
| Base canvas | `#07070A` | Desktop body and `--color-bedrock`. At 390 px, the body uses `#0E0E11` on the sampled pages. |
| Main panel | `#0E0E11` | Desktop auth card, cart panel, and `--background-color-ondark-base`. |
| Control surface | `#1E1E27` | Auth fields, search field shell, passkey control, nav hover. |
| Selected surface | `#282834` | Selected Discover item and Search’s All chip. Also a subtle border and field hover color. |
| Primary text | `#FFFFFF` | Display headings and field text. |
| Secondary text | `#C0C0D1` | Body, nav wrapper and cart description. The selected nav icon is white. |
| Placeholder text | `#9494A8` | Login, signup and overlay search placeholders. |
| Primary yellow | `#FCD23E` | Auth submit and empty cart action. Their sampled pointer hover used `#FDE48B`. |
| Disabled surface | `#4C4C5C` | Present in the resolved CSS as `--border-color-ondark-base`. The screenshot’s disabled fill was not verified. Live disabled review filters instead used `#1E1E27` with `#9494A8` labels. |
| Focus accent | — | `#5F5DFE` appears in the form border/ring and in separately named public focus-border and ring variables. |

The resolved CSS also exposes a low panel surface at `#14141A`, base spacing `.25rem`, and radii of `.25rem`, `.375rem`, `.5rem`, and `.75rem`. Those values are examples of browser-exposed variables. The raw JSON retains both the resolved variables and component-level styles so that matching a number does not imply a component’s exact token binding.

For the sampled opaque pairs, calculated WCAG-style sRGB contrast is **19.27:1** for white on the main panel, **10.74:1** for secondary text on that panel, **5.56:1** for the placeholder on the field surface, and **13.24:1** for dark text on gold. These checks cover specific color pairs. They do not establish conformance for the site.

## Component and layout measurements

Representative values below use the 1440×900 desktop run unless a different viewport is specified. Rectangles are in CSS px. Widths on fluid elements can vary.

| Element | Geometry and spacing | Typography and appearance |
| --- | --- | --- |
| Discovery hero | Heading box about 653×106, two lines | 48 px / 52.8 px, weight 600, tracking 1.2 px, white |
| Discovery game grid | Four columns at 1440 px. A sampled tile was 256.5×144.7 with an 8 px radius and a 20 px grid gap. | Artwork fills the tile. Its label area had 16 px padding. |
| Expanded navigation | 256 px sidebar allocation, 16 px initial inset, 224×48 items, 8 px item radius, 24×24 SVGs with 2 px stroked detail | Inactive transparent, hover `#1E1E27`, selected `#282834`. Main item wrapper 16 px / 24 px. The 600-weight selected label and icon are white. Inactive text is muted. |
| Compact navigation at 390 px | 390×64 bottom bar; measured controls 48×48. Separate 390×64 top header. | Selected Discover item retains the `#282834` surface; main actions stay in the bottom bar. |
| Login and signup panel | 960×596, 12 px corners, 1 px `#282834` border. Desktop fields and submit span 399 px. | `#0E0E11` panel, no computed panel shadow. Auth headings 32 px / 40 px, 600, tracking 0.8 px. |
| Auth provider buttons | Desktop buttons 48×48, 12 px horizontal gap, 8 px radius. | Live order was Google, Discord, Twitch, Whop, Facebook, Apple. White, `#7289DA`, `#B07BFF`, `#FA4616`, `#1976D2`, and black button backgrounds respectively. |
| Auth form controls | Email/password 46 px high, 16 px inline padding, 8 px radius, 1 px border. Submit 48 px high, passkey 40 px, both 8 px radius. | Fields 16 px / 24 px, 400. Main and passkey labels 14 px / 20 px, 600. Fields have two subtle shadow layers. |
| Search overlay | Search shell 560×46 desktop and 374×46 at 390 px, 8 px radius and 1 px border. All chip roughly 51×32 desktop. | Input 16 px / 24 px. All chip 12 px / 16 px, 600 desktop, full rounding, 1 px muted border. Focus initially lands inside the search field. |
| Cart panel | Desktop panel 560×868 with 16 px top/bottom inset at 900 px, 12 px radius and 1 px border. At 390 px the panel was 390×780 starting at y=64. | Panel has two black shadow layers on desktop. Title 16 px / 24 px, 600. Empty-state heading 24 px / 33 px, 600 with 0.6 px tracking. Gold action about 153×48 on desktop. |
| Game and creator | Fortnite game label 20 px / 28 px; section heading 16 px / 24 px. Creator title 24 px / 32 px. | These samples use the body font stack at 600. The sampled profile’s join button was about 119×40, white with dark text, 8 px radius. |
| Guide and masterclass | Desktop product titles use a 758 px title column at 1440 px. The masterclass wrapped onto two lines. The first visible curriculum row was 674×24, with 8 px gaps. | Product titles 40 px / 50 px, 600, tracking 1 px. The masterclass’s public Add to cart control was 288×40 in the side panel, 8 px radius, slate fill. |

### Interaction observations

- **Navigation.** Default Search is transparent. Hover and mouse-down use `#1E1E27` on the sample. Selected Discovery stays `#282834`. The nav transition lists colors, fill, and stroke at **150 ms** with `cubic-bezier(0.4, 0, 0.2, 1)`. Desktop keyboard focus on the sampled rail items computed to a browser `auto` outline, 1 px and `#101010`, rather than the violet form ring. Its visibility on the dark surface merits independent scrutiny when designing Path to Pro.
- **Auth fields and submit.** The email field changed to `#282834` on hover. Keyboard focus used a `#5F5DFE` border and a translucent 3 px violet ring. The field’s color, background and shadow transition was **150 ms** with the navigation easing. The submit changed from gold to `#FDE48B` on hover, retained that color in the sampled mouse-down, and used a 2 px violet ring on keyboard focus. The submit uses **200 ms**, `cubic-bezier(0.76, 0, 0.24, 1)`, for its `all` transition. The observed pointer press and keyboard focus flags are in the computed data.
- **Search.** Opening produced a keyboard-focused search field. The initial browse results and a public “Fortnite” query both loaded at all three sizes. Escape closed the overlay and restored focus to its opener in the sampled runs.
- **Cart.** The public empty-state drawer opened and Escape dismissed it at every requested size. Immediate focus restoration was observed at 390 px and was not observed in the two desktop runs. The outer drawer’s transform transition was **500 ms**, `cubic-bezier(0.32, 0.72, 0, 1)`.
- **Disabled.** The unsigned-in auth submit controls remained enabled with blank fields, so there was no public disabled auth variant to sample without submitting. Native disabled review filter buttons on the public guide and masterclass were available. The 1440 px samples measured 36 px high, with a slate background, muted label, and opacity 1. The supplied onboarding estimate remains a screenshot observation.

## Responsive behavior

| Adjacent widths tested | Observed behavior |
| --- | --- |
| **1280 / 1279 px** | Login’s 960×596 horizontal card switches to a stacked layout below 1280 px. The sampled email field goes from 399 px to 352 px. Discovery retained its expanded rail on both sides of this boundary. |
| **1024 / 1023 px** | Discovery replaces its expanded rail with bottom navigation below 1024 px. The separate header spans the viewport, and the hero heading drops from 48 px to 40 px. Login’s page canvas also changes from `#07070A` to `#0E0E11` below 1024 px. |
| **640 / 639 px** | Discovery’s hero heading drops from 40 px to 24 px. |
| **390 px** | Login field is 342×46 with a 24 px inset; heading is 20 px / 27.5 px. The Cart starts below the header and spans the viewport width. |

The compact navigation is a viewport-driven layout. The public control scan did not reveal a manual collapse or expand toggle in the Discovery shell.

## Published guidance and product verification

| Brand documentation | Guidance documented | Public product evidence |
| --- | --- | --- |
| [Typography](https://reasonable-moose-gold.supernova-docs.io/latest/brand/typography-nb8I77wT) | Marketing uses Clash Display Medium and Semibold with Suisse Int’l for body and labels, generally up to Semibold. Inter is given as a substitute when custom fonts are unavailable. | The sampled display headings computed to `ClashDisplay`, and Chromium identified rendered glyphs as `Clash Display Semibold` / `ClashDisplay-Semibold`. Body and controls generally computed to `Suisse Intl`; the browser font set showed loaded 400/500/600 faces. Chromium returned an unnamed custom face with PostScript label `Font` on several body and control text samples, so its internal typeface name could not be independently confirmed from that field. |
| [Color](https://reasonable-moose-gold.supernova-docs.io/latest/brand/color-vhsbS03A) | Marketing centers Warm Gold with Rich Black and Pure White, supported by Emerald, Neon, Bubblegum, and Red for selected purposes. | The live product’s gold action, violet focus and dark neutrals were measured independently. The marketing swatch names are recorded as published. Exact swatch hex values were unavailable in the inspected swatch rendering. |
| [Icons](https://reasonable-moose-gold.supernova-docs.io/latest/brand/icons-U6YDgBEl) | Font Awesome Classic Regular/Solid is listed for the brand. | Sampled public Discovery/Search/Cart controls used inline SVGs with measured dimensions and stroke widths. The sampled product SVGs lacked identifying Font Awesome prefixes or classes. The library for those glyphs remains unverified. |
| [Visual language](https://reasonable-moose-gold.supernova-docs.io/latest/brand/visual-language-8Lof4Lgg) | Rounded cards, consistent type, game-inspired forms and illustration layering express progress and energy. | The auth card and cart use illustration to carry personality while the restrained fields and actions remain clear. The desktop login composition gives artwork and the form separate areas; the mobile layout stacks them. |

## Principles for an original Path to Pro implementation

- Use background depth to communicate role and selection, while preserving separate, visible keyboard-focus cues.
- Keep primary action hierarchy clear. Auth providers, secondary actions, and form submission serve different tasks even when they sit close together.
- Preserve the main destinations as navigation changes from rail to compact controls, with an obvious selection and accessible labels.
- Let project-owned artwork support a compatible layout and allow room for it on smaller screens. Keep the approved Path to Pro typography and icon system as the implementation baseline.
- The requested Path to Pro provider list is **Google, Discord, Twitter/X, and Twitch**. The public Metafy sample showed six providers and did not include Twitter/X.

## Full-page screenshot index

| Surface | 1440 × 900 | 1920 × 1080 | 390 × 844 |
| --- | --- | --- | --- |
| Discovery | [1440 × 900](screenshots/full-page/discovery-1440x900.png) | [1920 × 1080](screenshots/full-page/discovery-1920x1080.png) | [390 × 844](screenshots/full-page/discovery-390x844.png) |
| Login | [1440 × 900](screenshots/full-page/login-1440x900.png) | [1920 × 1080](screenshots/full-page/login-1920x1080.png) | [390 × 844](screenshots/full-page/login-390x844.png) |
| Signup | [1440 × 900](screenshots/full-page/signup-1440x900.png) | [1920 × 1080](screenshots/full-page/signup-1920x1080.png) | [390 × 844](screenshots/full-page/signup-390x844.png) |
| Fortnite Sessions | [1440 × 900](screenshots/full-page/game-1440x900.png) | [1920 × 1080](screenshots/full-page/game-1920x1080.png) | [390 × 844](screenshots/full-page/game-390x844.png) |
| Fortnite Guides | [1440 × 900](screenshots/full-page/gameGuides-1440x900.png) | [1920 × 1080](screenshots/full-page/gameGuides-1920x1080.png) | [390 × 844](screenshots/full-page/gameGuides-390x844.png) |
| Creator community | [1440 × 900](screenshots/full-page/creator-1440x900.png) | [1920 × 1080](screenshots/full-page/creator-1920x1080.png) | [390 × 844](screenshots/full-page/creator-390x844.png) |
| Public guide | [1440 × 900](screenshots/full-page/guide-1440x900.png) | [1920 × 1080](screenshots/full-page/guide-1920x1080.png) | [390 × 844](screenshots/full-page/guide-390x844.png) |
| Masterclass | [1440 × 900](screenshots/full-page/course-1440x900.png) | [1920 × 1080](screenshots/full-page/course-1920x1080.png) | [390 × 844](screenshots/full-page/course-390x844.png) |

## Files and limits

- [Extracted tokens](extracted-tokens.json) contains provenance-tagged live values, marketing statements, and brief estimates.
- [Computed styles](computed-styles.json) includes capture metadata, measured DOM samples, selected CSS variables, and responsive observations.
- [Component screenshots](screenshots/components/) cover navigation, auth, focus, Search, Cart, and product interface samples. [Full-page screenshots](screenshots/full-page/) cover the eight public routes across all three viewports. A few useful starting points are the [desktop rail](screenshots/components/navigation-1440x900.png), [mobile navigation](screenshots/components/navigation-390x844.png), [desktop login focus](screenshots/components/login-field-focus-1440x900.png), [mobile search results](screenshots/components/search-query-390x844.png), and [mobile empty cart](screenshots/components/cart-empty-390x844.png).
- The signed-in onboarding screenshot was treated as a supplied reference. Account creation, post-signup screens, and authenticated content were outside public coverage. The Fortnite Sessions list continued loading more results as it was scrolled. Desktop captures stop after 17 segments. Dynamic listings, recommendations, and image availability may vary between runs. Chromium blocked some desktop thumbnails from the site’s image host during Search. The controls and result text rendered. No font files, source code, or standalone brand artwork were saved. Path to Pro source and toolkit files were untouched.
