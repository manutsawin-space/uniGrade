# UniGrade · Coastal Academic Workspace

A practical, responsive Thai academic workspace. The interface emphasizes the current term, the next action, and the separation of recorded results from hypothetical scenarios.

## Visual system

- **Color:** semantic values in [design-system.css](design-system.css), with daylight blue/white and night surfaces. Use `--paper`, `--canvas`, `--ink`, `--ink2`, `--border`, `--accent` and grade-specific colors rather than hard-coded colors in individual views.
- **Type:** locally served Plus Jakarta Sans and Noto Sans Thai, tabular figures for GPA and scores.
- **Controls:** 44 px standard control height and mobile hit target, 38 px compact desktop variant, 12 px control radius, 20 px panels. Use shared button and focus styles.
- **Motion:** short state transitions; no animation required to understand feedback. Navigation, dialogs, controls, forecast updates and PDF loading respect reduced motion. Shared motion timing lives in `motion.css`, loaded last for semantic controls across routes, including the standalone finder and dynamic forms. `press-feedback.js` adds an immediate short press for touch, mouse and keyboard, and observes only hidden/open attribute changes for lightweight form/disclosure entry. Fields retain native pickers and input, switches interpolate their thumbs, and selected/disabled/focus states transition without changing geometry. Closing, focus and saving remain synchronous. Reduced motion uses color/brightness only; the Liquid Glass dock retains its own interaction. No artificial loading states or full-page animations on mobile dock changes.
- **Layout:** persistent workspace navigation on desktop; responsive bottom navigation on mobile; login has a centered action-first sign-in card over the full-viewport coastal image, with a single sign-in heading, two primary/secondary entry paths, a lower-emphasis REG action and legal links outside the card.

## Stylesheet ownership

| File | Responsibility |
|---|---|
| `design-system.css` | Theme tokens, self-hosted fonts, common controls and visual semantics |
| `burapha.css` | View-specific workspace and responsive rules |
| `access.css` | Authentication and grade-planner presentation |
| `interaction.css` | Task-first controls, mobile target sizes and comparison table; loaded last |
| `legacy-base.css` | Original base and print/compatibility rules |
| `legacy-features.css` | Original REG, AI and PIN feature rules |
| `legacy-layout.css` | Original mobile, workspace and PWA layout rules |

Keep shared control rules in the design system; avoid adding identical overrides in multiple files. The shell preserves the existing cascade while legacy views are migrated incrementally. Update the matching version in index.html and precache list in unigrade-sw.js together when a stylesheet changes.

Historical login fragments and visuals live in [archive/template](archive/template/README.md). Keep this material outside the runtime shell.
- **PDF:** the preview, direct PDF and print route share the white A4 report layout in `pdf-report.css`. Preview pages are measured at print size; the printable report honors the hide-grades setting.

- **Mobile dock:** the optional Zaki Sheriff GlassNav renderer provides the refractive lens and drag-to-select interaction on eligible screens up to 900px. UniGrade retains its icons, labels, route handlers and fallback dock for privacy, accessibility preferences and loading failures. Desktop navigation remains unchanged. See [adapter documentation](tools/zaki-dock/README.md).

## Task-first mobile interaction

- Keep one prominent action for the next task; put add score and add schedule actions before their lists.
- Make touch targets at least 44 × 44 CSS px where space permits. Only the seven-column calendar on very narrow screens uses narrower (at least 38 px) days with 46 px height and a direct date input as an alternative. Desktop compact controls remain available.
- Show alternative GPA plans side by side, with grade locks per course and direct validated numeric goal input. Record grades and forecasts remain separate.
- Keep confirmation for destructive actions, retain unsaved form state when changing calendar entry type or rejecting draft discard, and keep toast overlays non-interactive.

## Score entry

One editor is shared by course details, Dashboard and Calendar. Keep the category selector available at add and edit, pair earned/max scores, and show weighted contribution and remaining allocation as the user enters values. An empty earned score remains pending; numeric zero remains a recorded score. Use progressive disclosure for deadline, inclusion and deletion. The name is optional and generated from the selected category when absent. Use the existing validated save/rollback path; cancel or in-app navigation asks before discarding changed score fields. See [score editor audit](tests/score-editor-audit.md).

## Workspace safety and shortcuts

- Keep changed Dashboard quick-add, Calendar, course, score and note forms intact until the user explicitly discards them. Browser history entries have a route index; on an in-app history traversal with an unsaved draft the app first returns to the current entry (then allows the requested traversal on confirmation). Browser reload/exit uses the platform's native beforeunload prompt plus separately stored, account-scoped local recovery for tracked forms; restoration is explicit and never auto-submits grades.
- Course copy/delete, note writes and term mutations must check local persistence before announcing success. A course copy receives new IDs and does not reuse the REG course identity or the original earned grades.
- Use one add-score entry point per course. Empty categories are collapsed by default, without duplicate add buttons. New scores can be saved and followed by the next entry without reopening from the list.
- PDF and share reports are reachable from Analytics as well as Settings and global command search.

The eight original legacy sheets are preserved in `archive/template/legacy-css/` and, temporarily, at their old root URLs for previously installed clients. The active shell uses three ordered bundles; sections retain byte-for-byte original declarations and order. New shared tokens/controls belong in `design-system.css`; view-specific adjustments in `burapha.css`. Do not edit archived copies as runtime CSS. Remove the compatibility aliases only after browser and old-PWA migration qualification.

## Final release workspace layout

The calendar toolbar, month and agenda are independent layout groups. The month and agenda align at the top on wide screens, stack in reading order on compact screens, and the agenda fills the available width when the month is hidden. Keep course actions beside their related content; use an auto-fit desktop directory and compact category headers. The workspace render-error state provides a retry without clearing stored grade data.
