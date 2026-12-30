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
| H9 | Partial | Scoped conflicting desktop CSS; not a global cascade rewrite. |
| M1 | Partial | Calendar export secondary, selected filters and completion controls, compact desktop actions; visual hierarchy needs device testing. |
| M2 | Implemented | Consistent two groups and names, Bluda sidebar entry. |
| M3 | Partial | Tokenized small radii and composer action radius; legacy overrides remain. |
| M4 | Implemented | REG sidebar link remains present on dashboard desktop. |
| M5 | Partial | Hide global finder in mobile settings; full header redesign still pending. |
| M6 | Partial | Default avatar now distinct from brand; overdue priority. Remaining dashboard layout review. |
| M7 | Implemented | Empty directory has add-course CTA; top action retained to keep current form toggle available. |
| M8 | Implemented | One accessible input label, solid underline, single-plan width. |
| M9 | Implemented | Desktop report actions align right. |
| M10 | Partial | Hide duplicate add-score action during editor; remove number spinners, compact quota meter, weight limit already enforced. Visual editor review pending. |
| M11 | Partial | Semantic danger and grade colors fixed; remaining legacy hardcoded values require context-specific review. |
| M12 | Implemented | Privacy indicator uses flat surface tokens rather than inline blur. |
| M13 | Deferred | Existing body-font numeric styles retained; comprehensive typography review needed. |
| M14 | Partial | Bluda setting icon is SVG; other Unicode and stroke variants remain. |
| M15 | Partial | Bluda copy standardized in assistant entry points; full glossary review pending. |
| M16 | Partial | Key controls have 38px/44px minimums; full measured touch target pass pending. |
| M17 | Implemented | Prompt focus/validation, Finder arrow navigation and platform shortcut, desktop detail Escape. |
| M18 | Partial | Invalid model action JSON feedback, status failure feedback, REG busy semantics; share revoke and reorder review pending. |
| M19 | Partial | Default static button types, profile images, GPA label, prompt error semantics; further form semantics review needed. |
| M20 | Partial | Privacy indicator inline style migrated; other dynamic and static styles remain. |
| M21 | Implemented | Settings icons keyed by target rather than current DOM order. |
| L1 | Deferred | Retain old root CSS aliases for installed PWA compatibility per DESIGN.md. |
| L2 | Deferred | Retain legacy mascot assets until old-client/offline migration qualified. |
| L3 | Implemented | Retired site updated stylesheet and shore mark; redirect allowlist preserved. |
| L4 | Implemented | Manifest/canvas colors aligned; browser meta follows theme. |
| L5 | Implemented | Both self-hosted fonts preloaded. |
| L6 | Implemented | SRI-protected lazy legacy link decompressor, loading and error states. |
| L7 | Partial | Shorter feedback motion; remaining scale variants need browser verification. |
| L8 | Deferred | Keep nested settings and PIN as existing modals to preserve navigation/security flow. |
| L9 | Partial | Reject invalid quota progress values; full shadow-token unification pending. |
| L10 | Partial | Validate seeded assistant scope; duplicate nav utility remains. |
| L11 | Implemented | Removed stale login disclosure selector from browser scripts. |

Regression coverage: existing npm test suite plus 6 audit-specific checks. Browser scripts are not part of npm test; device-level visual and offline upgrade checks remain separate.
