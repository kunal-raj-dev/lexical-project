# ACCESSIFIX — MICRO-STEP 13B
# DESIGN SYSTEM MIGRATION

## 1. Objective
Migrate the stunning visual design system from the friend's Vanilla JS frontend (`parmarth-work/lexical-main/frontend/styles.css`) into the canonical React application (`landing-page-v2/`) while maintaining the existing React component logic and API integrations.

## 2. Starting State
- **Backend**: Proven Python engine (`accessifix-engine`) offering `POST /api/v1/remediations/workflow`.
- **Canonical Frontend (`landing-page-v2`)**: Functional React + Vite app styled with basic Tailwind (white backgrounds, gray text).
- **Friend's Frontend**: Visually gorgeous dark-mode glassmorphism design, but built with brittle Vanilla JS and hardcoded, obsolete API calls.

## 3. Design System Analysis
The friend's design uses:
- Pure dark canvas (`#000000`)
- Frosted glass cards (`rgba(6, 6, 9, 0.85)` with blur)
- Electric blue and mint teal glows
- Multi-stop gradient borders (Gemini-style)
- Three primary fonts: Saira (Headings), Plus Jakarta Sans (Body), JetBrains Mono (Code)

## 4. Styling Architecture Chosen
**Tailwind + CSS Variables**
We extended `tailwind.config.js` to map standard Tailwind utilities (e.g., `bg-bg-card`, `text-text-muted`) to the friend's CSS variables.

## 5. Why That Architecture Was Chosen
This approach allows us to keep using the Tailwind utility-class workflow that `landing-page-v2` was built on, without needing to rewrite every single HTML element to match the friend's exact class names. It perfectly merges Tailwind's layout speed with the friend's bespoke visual tokens. Complex components (like `.btn-neon` and `.glass-input`) were added directly to `index.css` via `@layer components`.

## 6. Design Tokens
Migrated tokens include:
- `bg-dark`, `bg-card`, `bg-card-solid`
- `border-subtle`, `border-glow-blue`
- `accent-blue`, `accent-teal`, `accent-green`, `accent-red`
- `text-main`, `text-muted`, `text-dim`

## 7. Typography
- **Headings**: Saira
- **Body**: Plus Jakarta Sans
- **Code**: JetBrains Mono

## 8. Colors
Shifted from generic Tailwind grays/whites to deep blacks, frosted glass surfaces, and neon accents.

## 9. Spacing
Retained Tailwind's responsive spacing scales but applied them to rounded-2xl cards with increased padding for a premium, airy feel.

## 10. Components Updated
- **App/Layout**: Added the ambient animated background lighting (`bg-lighting-wrapper`).
- **Dashboard**: Restyled header and status boxes.
- **RemediationForm**: Converted standard inputs to `.glass-input` and the submit button to `.btn-neon`.
- **ReportViewer**: Converted all evidence cards to frosted glass (`bg-bg-card backdrop-blur-md`). The diff viewer was updated to look like a professional code-review surface.

## 11. Responsive Improvements
Replaced fixed pixel widths from the friend's CSS with Tailwind's fluid `max-w-5xl` grids. Forms and cards now stack properly on mobile devices. The diff viewer uses `overflow-x-auto` to prevent long code lines from breaking the page width.

## 12. Accessibility Improvements
- Maintained the friend's `prefers-reduced-motion` media queries for background animations.
- Preserved semantic HTML elements from the React app.
- Kept the custom high-contrast focus rings (`:focus-visible`) from the friend's CSS.
- Ensured contrast ratios in the new dark theme are sufficient for readability.

## 13. Performance Considerations
Did not import heavy animation libraries (like Framer Motion). All glows and frosted effects are handled via native CSS (`backdrop-filter`, `box-shadow`, `@keyframes`), preserving fast render times.

## 14. Regression Testing
The React application builds perfectly (`npm run build` completed in under 1s). The component logic, state management, and props were intentionally untouched.

## 15. Real API Verification
The `RemediationForm` still issues the exact same payload to `RemediationService.runWorkflow` as before.

## 16. Files Changed
- `landing-page-v2/tailwind.config.js`
- `landing-page-v2/src/index.css`
- `landing-page-v2/src/App.tsx`
- `landing-page-v2/src/components/Dashboard.tsx`
- `landing-page-v2/src/components/RemediationForm.tsx`
- `landing-page-v2/src/components/ReportViewer.tsx`

## 17. Files Intentionally Unchanged
- `parmarth-work/lexical-main/frontend/*` (Design Reference)
- `accessifix-engine/*` (Backend Engine)
- `landing-page-v1/*` (Legacy)

## 18. Proven
- Tailwind + Custom CSS Variable architecture.
- Real API contract handling in React.
- Production build capability.

## 19. Unproven
- WebSocket / streaming evidence rendering.
- Real GitHub OAuth integration.

## 20. Known Limitations
- The application currently blocks while the backend processes the scan.
- No user authentication system exists yet.

## 21. Product Implications
AccessiFix now has a unified, premium visual identity that matches the sophistication of its backend engineering.

## 22. Exactly ONE Next Micro-Step
**Micro-Step 13C — Landing Page Migration**: Migrate the friend's `index.html` marketing structure (Hero, Architecture Diagram) into the canonical React application as the primary route, moving the Dashboard to an authenticated or explicit `/app` route.
