# Workspace UX follow-up — phase 1 and initial phase 2

## Implemented
- Confirmation for dirty quick course form, calendar form, course metadata, note and score editor on their applicable cancel/navigation paths.
- Indexed browser history: return to the current route before asking about a draft; confirmed Back/Forward resumes the requested traversal. Unknown legacy entries restore the current URL on cancel using replaceState. Beforeunload warns when a tracked draft is dirty; it is not persistent crash/reload recovery.
- Check durable local save for course deletion, duplication, notes, and term add/rename/delete/switch. Revert in-memory changes on failure. Copy does not retain the original REG code/status; it opens the new course.
- One add score action per course, collapse empty groups initially, add a save-and-continue action for new score items. Existing grade arithmetic/data shape unaffected.
- Shortcuts to PDF/share from Analytics, direct searchable report commands and context-sensitive report back label.

## Verification
- `npm test`: 51 original regression + 2 focus + 11 new workspace safety + 13 unit tests (77 total), passed.
- The new isolated harness executes real draft guard, history callback and mutation handlers against mock storage/history and synthetic records; it is not a device test.
- `tests/browser-workspace-safety.cjs` covers 320/390/1366 px, repeated scoring, browser Back cancel and accept, metadata cancel, calendar cancel and term switch, direct PDF preview. Requires Playwright plus Chromium. Browser binary unavailable in this execution environment; not run, no new screenshots. Existing browser coverage is not a substitute.
- No production, actual Google/REG, cloud conflict or real Safari testing. Existing unsaved drafts are not guaranteed to survive a browser crash/OS termination; browser beforeunload support varies.

## Remaining ordered backlog
1. Browser qualification for phase 1/2 (including legacy history, focus, keyboard and long forms); extend draft/state protection to account transitions, concurrent cloud snapshots and other editors.
2. Complete Course & Score UX: unify full and quick course forms without losing batch entry, consolidate directory filters, inspect button feedback.
3. Calendar: separate completion status from grade status, overdue/finished list, direct task edit and responsive month/list views; verify export/migration semantics.
4. GPA planner/Dashboard: simplify exact target entry, independent per-term goals and saved forecast locks, prioritize next actions, reduce redundant UI.
5. Design system/accessibility: portrait/landscape compatibility, all-route mobile/tablet/desktop light/dark and keyboard testing, consolidate legacy CSS, verify motion and loading.

## Phase 3–5 implementation follow-up
- Calendar shows overdue and pending items by default; completed work has an independent boolean (legacy data defaults to pending). Mark done/undo, edit date and title directly without modifying the score or changing the category, and remove only the deadline with explicit confirmation. Hide/show month grid and use status/source filters. The upcoming ICS export excludes completed items; full export includes them. A course copy clears task completion.
- Dashboard shows overdue task count; completed tasks are excluded from upcoming course summaries. Date-only cutoffs use Bangkok time.
- Term GPA target and forecast locks are now persisted with their term, with legacy global target as a fallback. GPAX remains a separate global goal. Exact input and four presets replace the slider UI; invalid prior locks are disclosed rather than silently presented as valid. Grades remain unchanged.
- Quick add supports the optional REG course code while preserving the fast entry path; full course editor remains for detailed setup. Removed the portrait-only orientation blocker and allowed rotation in the PWA manifest.
- Cloud snapshots no longer replace a tracked open draft; a divergent snapshot flags a conflict. Explicit recovery routes through draft confirmation. This is not multi-device conflict resolution testing.
- Offline versions updated in lockstep. No secrets, actual records, or legacy assets removed.
- Verification: npm test passes 81 checks (53 regression + 2 focus + 11 workspace safety + 15 unit). Added normalization round-trip and calendar export cases. Extended mobile browser journey with edit/completion/undo and month toggle. Playwright launch failed because Chromium executable is missing; /usr/bin/chromium is only a wrapper with missing executable. No new screenshots.
- Remaining release gates: browser qualification on all routes/themes/sizes, real mobile landscape and keyboard/VoiceOver, CSS consolidation after visual review, account transitions/cloud conflict/REG/auth with approved test credentials, crash recovery, deployment and production smoke test. Course creation retains quick and full variants rather than a complete unified editor. No merge/deploy.

## Follow-up audit implementation (after 0564193)
- Backup/Guest import now previews new terms, new courses, matched terms and skipped duplicates; merges matching terms conservatively without replacing existing course data or calendar. Exact REG code, same-name uncoded course and known REG term/account are considered. Imported forecast locks preserve unique original IDs through normalization. Ambiguous same-name courses are skipped rather than overwritten. A separate manual reconciliation UI for uncertain identities is still needed.
- Cloud conflict now offers an explicit local/cloud choice with term/course totals, changed-term count, other-side recovery copy, owner/generation checks and confirmation. A same-account storage event blocks subsequent stale-tab saves and offers backup/reload. This is a protective guard, not atomic multi-tab transaction or field-level merge; live test is outstanding.
- GPA exact form is guarded on view/scope/lock change and explicit sign-out. Same-credit plans now use distinct mathematical grade distributions rather than permutations, and course names link to detail. Forecast remapping does not change actual grades.
- Calendar REG events are available on each day of the interval, past REG items can be viewed; tasks grouped by overdue/today/upcoming/completed, compact task row with completion, title edit and secondary actions. Hiding calendar clears day filter. Directory includes overdue incomplete course tasks.
- Score save-and-continue has opt-in reuse of full score and weight (clamped to remaining allocation); Dashboard offers session-local resume course. Analytics no longer labels I/IP as excluded; count of GPA-bearing courses excludes zero-credit finalized courses. Existing login and PDF design stay unchanged pending browser qualification. A unified course creation form, complete draft recovery after reload/crash, richer analytics and CSS consolidation are still pending.
- Tests: 89 checks passed (58 regression + 2 focus + 12 workspace safety + 17 unit). Added duplicate backup, separate REG accounts, forecast ID collision, stale-tab guard, exact goal draft, multi-day REG and equal-credit scenario cases. Updated browser scripts for task menu, but browser launch fails due to missing Chromium. No new screenshot, real OAuth/REG/cloud/device or production verification. No merge/deploy.

## Shared course form, recovery and legacy CSS
- Dashboard and course directory use one course-create component and validation/save transaction, with optional REG code, duplicate-code check, save-and-add-next, cancellation, and a seeded detailed setup continuation.
- Local recovery stores tracked unsaved course creation, detailed course, score editor, calendar, exact GPA input, metadata and notes separately from actual grades. Account/term scope, baseline checks and versioned per-instance recovery prevent a stale edit from silently overwriting current data. Recovery is explicit; it does not auto-submit. Grade-sensitive drafts are not offered while privacy mode is on. Local browser storage is not encrypted; other editors and device/cloud recovery are not guaranteed.
- The active eight legacy style sheets now load in three ordered groups, preserving original bytes/cascade before the current design sheet. Archive copies and README document the original sources; old root URLs remain for compatibility with previous cached PWA clients until browser qualification. This is structural consolidation, not a complete semantic selector deduplication.
- npm test: 100 checks passed (58 regression + 2 focus + 12 workspace + 5 shared course + 23 unit). Added browser draft recovery journey at 390/1366 px. Browser launch remains blocked by missing Chromium; no screenshot or real device/auth/REG/production verification. No merge/deploy.

## Production Dashboard hotfix
- Reproduced on the live Guest app: blank Dashboard with `TypeError: Cannot read properties of undefined (reading 'regCode')`. First render or term change used a boolean false for the previous form; its nested elements access threw before rendering content.
- Fixed missing-form handling and restored the current account/term/view guard of inline grade editing, which had been lost during shared-form extraction. Empty Dashboard manual entry now explicitly opens its form.
- Added a VM harness executing the real Dashboard renderer and grade handler: first render, populated term, term change, draft preservation and stale view edit guard. Confirmed the old code fails the new harness at the observed exception; all 105 checks pass with fix. Updated app and offline cache versions. No data migration or grade calculation change.
