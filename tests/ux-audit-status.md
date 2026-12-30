# UX/UI audit follow-up — 2026-12-30

Compared against the 43-item UX/UI Audit Checklist, preserving the Coastal design system. "Implemented" means a source-level change (or confirmed existing implementation), not a claim that all viewport/device combinations have been visually checked.

| ID | Status | Result / remaining qualification |
|---|---|---|
| C1 | Implemented previously | Bluda destructive primary action uses on-action. |
| C2 | Implemented | Short-viewport conversation scroll and mascot/description collapse at 640px; 320×568 visual check still needed. |
| H1 | Implemented | Desktop directory styles no longer override detail row danger; explicit red semantic detail treatment. |
| H2 | Implemented | No new F targets via UI or Bluda; retain historical grades and F in actual results and forecasts. |
| H3 | Implemented | Analytics segments and dots use semantic grade foreground tokens. |
| H4 | Implemented previously | Custom confirmation for native Bluda undo. |
| H5 | Implemented | New-tab REG anchor with noopener/noreferrer. |
| H6 | Implemented | Ledger title cell and rowgroup semantics fixed. |
| H7 | Implemented | Mobile urgent summary prefers overdue tasks, course directory identifies overdue, calendar has overdue filter. |
| H8 | Implemented | Fix undefined radius and destructive foreground in cited rules. |
| H9 | Partial | Removed 2 provably duplicate important declarations; scoped settings, added semantic tokens. Global override rewrite still needs visual baseline. |
| M1 | Implemented | Compact wrapping calendar actions, outlined export, date control alignment, active filter token and circular completion; actual small-screen metrics still require device qualification. |
| M2 | Implemented | Consistent two groups and names, Bluda sidebar entry. |
| M3 | Partial | Tokenized 11px control radii, consistent composer/actions and settings hover; legacy list and panel overrides remain. |
| M4 | Implemented | REG sidebar link remains present on dashboard desktop. |
| M5 | Implemented | Mobile settings and Bluda have back control, consistent Thai title, no redundant search or term selector, owner/term-scoped return route. |
| M6 | Implemented | Default avatar, clearer pending filter, urgent color and arrow; course deadline rows no longer duplicate chevron/edit affordance; desktop agenda action alignment. |
| M7 | Implemented | Empty directory has add-course CTA; top action retained to keep current form toggle available. |
| M8 | Implemented | One accessible input label, solid underline, single-plan width. |
| M9 | Implemented | Desktop report actions align right. |
| M10 | Implemented | Three actions fit in one desktop score action row, SVG options disclosure, model selector intrinsic width, existing weight checks and compact quota preserved. |
| M11 | Partial | Migrated the audit’s cited toast, score warning, selected grade/preset, weight and glass colors to theme tokens; remaining historic hardcoded values require full visual review. |
| M12 | Implemented | Privacy indicator uses flat surface tokens rather than inline blur. |
| M13 | Partial | Actual monospace token for email/code, numeric body font for grade/GPA readouts and caption/body scale. Remaining historical font sizes require broader review. |
| M14 | Partial | SVG back/plus/score options/nav icons and dynamic toggles; some historical Unicode controls remain. |
| M15 | Partial | Main menu, privacy/account, dashboard, chat and native page names aligned; retained REG parsing aliases for compatibility and some historical copy. |
| M16 | Implemented | Cited controls have 38px desktop / 44px mobile min-height and sidebar minimum width; measured device verification is still pending. |
| M17 | Implemented | Prompt focus/validation, Finder arrow navigation and platform shortcut, desktop detail Escape. |
| M18 | Implemented | Owner-scoped share revoke lock, accessible busy/error state, reorder grab cursor only when real Sortable is loaded (up/down remains offline). |
| M19 | Implemented | Dashboard summary heading, calendar buttons, score input label, share revoke label, report visible label, numeric bounds/autocomplete and initial neutral theme toggle name. |
| M20 | Partial | Migrated settings profile and reorder static inline styles; dynamic animation delay and other legacy inline styles remain. |
| M21 | Implemented | Settings icons keyed by target rather than current DOM order. |
| L1 | Deferred | Retain old root CSS aliases for installed PWA compatibility per DESIGN.md. |
| L2 | Deferred | Retain legacy mascot assets until old-client/offline migration qualified. |
| L3 | Implemented | Retired site updated stylesheet and shore mark; redirect allowlist preserved. |
| L4 | Implemented | Manifest/canvas colors aligned; browser meta follows theme. |
| L5 | Implemented | Both self-hosted fonts preloaded. |
| L6 | Implemented | SRI-protected lazy legacy link decompressor, loading and error states. |
| L7 | Implemented | Press scale .98, 2px focus offset, 160ms motion state; reduced-motion branch preserved. |
| L8 | Partial | Settings search shortcut visible when inside desktop details. Keep nested profile/history and PIN modals for existing back/focus/security behavior. |
| L9 | Partial | Shared launch, shadow, dock fill and brand surface tokens; several historical decorative shadows remain. |
| L10 | Implemented | Single mobile-tabs.js utility shared by fallback and enhanced navigation, offline precached. Scope already validated. |
| L11 | Implemented | Removed stale login disclosure selector from browser scripts. |

Regression coverage: existing npm test suite plus 10 audit-specific checks (115 Node tests and 72 legacy checks). Browser scripts are not part of npm test; device-level visual and offline upgrade checks remain separate.
