# Build roadmap

Phases are ordered by dependency, not by preference: Phase 1 rewrites assumptions
that every later phase encodes, so doing it late means doing it twice. Each phase
has a gate — a concrete, checkable condition — rather than a vague finish line.

| Phase | Scope | Gate | Status |
| --- | --- | --- | --- |
| 0 | Storefront foundation, checkout, admin, SEO, images, a11y baseline | Lint clean, build passing, images under budget | ✅ Complete |
| 1 | TypeScript, listing discriminator, attribute registry, TanStack Query + MSW, design tokens + Storybook | `tsc --noEmit` clean; a new category needs only a data change; Storybook builds | ✅ Complete |
| 2 | Three verticals end to end (phone / car / plumber), dynamic facets, location, currency | All three fulfillment flows browse → detail → correct primary action | ✅ Complete |
| 3 | Seller onboarding, listing wizard, dashboard, storefront, multi-vendor cart split | A two-seller cart yields two sub-orders whose totals and commission reconcile to the parent | ✅ Complete |
| 4 | Commission rules, boost packages, plan tiers, moderation queue, payouts | Admin can set a take rate, approve a listing, sell a boost, and see all three revenue streams reconcile | ✅ Complete |
| 5 | Chat, structured offers, escrow, trust and reporting | An offer accepted in one tab produces a payable checkout in another | ✅ Complete |
| 6 | Performance budgets, full i18n coverage, WCAG audit, E2E, CI, docs | CI gates lint, types, unit, E2E and a performance budget — and the README shows the numbers | 🔶 Partial |

## Phase 6 detail

**Done**

- Playwright E2E — 13 tests covering the buyer funnel, route guards, all three
  roles, and the demo role switcher, run against the production build
- GitHub Actions CI gating typecheck, lint, 74 unit tests, E2E, production build
  and Storybook build
- README with architecture diagram, and five decision records in `docs/adr/`
- Demo role switcher so a reviewer sees all three sides in one click
- Amharic/English with Ethiopic typography, Ethiopian calendar, ETB/USD
- Image payload cut from 2.8 MB to 301 KB; route-level code splitting
- PWA manifest and an offline draft queue

**Outstanding**

- Lighthouse budgets in CI, with before/after numbers published under 3G throttling
- `axe` automation in CI (Storybook has the a11y addon; nothing gates on it)
- A real caching service worker — the manifest and draft queue exist, but HTTP
  response caching does not, so "works offline" is narrower than it sounds
- Full i18n coverage of page copy; 29 of 32 keys are wired but most body text is
  still hardcoded English
- Finish the `.jsx` → `.tsx` migration, or enable `checkJs`. JSX files are not
  type-checked today, which is how a missing import once reached `main` with a
  broken build

## Deliberately not built

- **Real payments.** Telebirr, CBE Birr, and Chapa appear as checkout options and
  settle nothing. Wiring them needs a backend and a merchant account.
- **Server-side authorization.** `AdminRoute` and `ProtectedRoute` are UI
  affordances; the code says so. Every role check must be redone server-side.
- **Blended ad ranking.** Promoted listings stay out of organic ranking on purpose
  — see [ADR 0005](adr/0005-promoted-listings-outside-organic-ranking.md).
