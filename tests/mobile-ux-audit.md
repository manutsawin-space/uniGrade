# Task-first mobile UX audit

## Findings and decisions

| Screen | Friction observed | Change |
| --- | --- | --- |
| Login | Guide links had small touch areas | Increase target size without changing authentication |
| Dashboard / term | Compact term selector; small shortcut and deadline actions | 44 px mobile targets; preserve quick actions and term switching |
| Subjects / draft | Import competed with manual add; narrow credit presets | Make Add course primary, label REG based on connection status, widen credit controls |
| Score / grade | Users scrolled to the category to add a score; edit control was 36 px | Direct Add score action with existing category editor; increase edit and input targets |
| GPA / GPAX | Slider lacked precise numeric entry; repeated plan lists required scrolling past locks | Validated numeric input, side-by-side comparison with lock per row and separate scope |
| Analytics | Small coaching and next-step controls | Larger mobile touch targets; no changes to calculations |
| Calendar | Edit action was 30 px, month days short, repeated month changes for distant dates | 44 px controls (46 px day height on narrow screens), native direct date jump, selected date/count, add actions above calendar; preserve draft fields |
| Settings / dialogs | Some compact controls and mobile keyboard zoom risk | Increase touch targets and editable font size, preserve confirmations, focus and settings search |

The initial browser inspection covered Login, Dashboard, Subjects, Targets, Analytics, Calendar, Settings, score detail, aggregate-grade detail and course draft at widths 320, 390, 820 and 1366 CSS px. Existing navigation, grade arithmetic and storage remain unchanged. At 320 px seven calendar columns cannot fit 44 px wide inside the card; use approximately 39 × 46 px day cells and provide a direct native date input. The toast layer remains non-interactive. Forecast locks remain session-only (explicitly noted in UI).

## Verification

- `npm test`: 51 regression checks, 2 focus/confirmation checks, 13 unit tests.
- `browser-mobile-ux.cjs`: five viewport/theme combinations (320 light, 390 light/dark, 820 dark, 1366 light), reduced-motion, mobile touch, desktop click. Tests exact target input, invalid input, separate GPA/GPAX, course locks, draft discard/cancel, score entry, direct calendar date, task draft preservation, saving, edit dialog and main navigation.
- `browser-access.cjs`: eight viewport/theme combinations (320/390/820/1366, light/dark), mock login cancellation/offline, guest, GPA plans and locks, route layout and browser exceptions.
- Screenshots: [score entry](evidence/mobile-ux-score.png), [grade plans light](evidence/mobile-ux-plans-light.png), [grade plans dark](evidence/mobile-ux-plans-dark.png), [calendar](evidence/mobile-ux-calendar.png).

Run tests against a local HTTP server with Playwright available, using `TEST_URL` and optionally `CHROMIUM_PATH`. Test records are synthetic and Firebase is mocked; no live Google/REG sign-in, physical iOS device, genuine cloud sync or production deployment was verified. Existing phone landscape orientation behavior was not changed.
