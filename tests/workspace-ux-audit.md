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
