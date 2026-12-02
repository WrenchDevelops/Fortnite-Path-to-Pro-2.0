# Frontend work

- Consult `ui-ux-pro-max`, `frontend-design`, and `frontend-app-builder` when applicable. Follow the approved [Path to Pro design foundation](DESIGN.md).
- Reuse components in `src/components/ui` and shared styles in `src/styles`. Read the [audit](research/metafy-audit/METAFY-AUDIT.md) for measurement provenance. Use local tokens for implementation.
- Keep Sora, Inter, Lucide, and the original Path to Pro artwork. Preserve visible focus, keyboard access, accessible labels, and reduced-motion behavior.
- Verify frontend changes in Chromium at 1920×1080, 1440×900, and 390×844. Check desktop and compact navigation and capture screenshots of affected states. Follow the finalized foundation unless the user explicitly asks to change it.
- Every product page must adapt immediately when cart, chat, or notifications opens: use the shared product shell and its available-width container; use `app-page-frame` for fixed, independently scrolling page panels rather than custom viewport offsets. Reflow page content for its available width and verify all three drawers. In settings, hide the entire settings navigation, including compact controls, until the drawer closes.

## Next.js architecture

- Keep `/design-system` development-only. Keep toolkit specimens in `src/toolkit` and individual routes in the TypeScript App Router.
- Use Server Components for static structure and Client Components for interactions and browser APIs.
- Run `npm run check`, `npm test`, and `npm run build` before handing off changes.
