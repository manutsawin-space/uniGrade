# Score entry usability audit

## Findings and changes

| Previous friction | Improvement |
|---|---|
| Category hidden on direct add | Native category selector remains available when adding or editing; full categories cannot receive new entries. |
| Three narrow numeric fields in a row | Earned and maximum score share a row; weight has its own row and a remaining-weight shortcut. |
| Pending vs zero unclear | Pending hint and live feedback distinguish empty from numeric zero. |
| Extra fields compete with core score fields | Collapsible deadline, counting and delete controls; existing date/excluded status opens the section. |
| Inline/modal layouts diverge | Shared form, consistent controls and validation; inline add spans the card. |
| Accidental close can lose current input | Dirty confirmation on cancel, opening another score editor, normal in-app route and term changes. |
| Calendar edit can disappear from selected day | Follow the edited date after saving. |
| Quick-entry confirmation unclear | Pending placeholder and save feedback. |

No GPA formula, grading scale, sign-in or REG changes are part of this commit. Existing item IDs, weights, grades and saved data shape are retained.

## Verification

- `npm test`: 53 scripted PASS checks + 13 Node tests, all passed in the resumed workspace.
- `tests/browser-score-editor.cjs`: synthetic Guest fixture for 320/390/820/1366 px, light/dark, reduced motion, category picker, numeric limits, pending vs zero, weight shortcut, edit/move, discard confirmation and calendar/dashboard entry. The prior session produced the three screenshots below; the complete browser suite result was not retained across the resume. A new run was blocked because the Chromium executable is absent in the resumed environment. The final CSS adjustment keeps the inline cancel/save buttons in the same row; it is not covered by the earlier screenshots.
- No real Google/REG account, iOS Safari, live sync, hard reload or browser history draft recovery has been verified. Scope is the score workflow and related entry points, not a complete new audit of every route.

Run browser suite with local server: `python -m http.server 8856`; then `CHROMIUM_PATH=/path/to/chromium node tests/browser-score-editor.cjs` (requires Playwright).

Screenshots from the earlier browser run use synthetic data: [light](evidence/score-simple-light.jpg), [dark](evidence/score-simple-dark.jpg), [calendar](evidence/score-calendar-edit.jpg).
