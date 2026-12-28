# Access & GPA planner — validation evidence

All images are Chromium captures of the local development branch with synthetic academic data. No real student or account information was used. These images are review evidence, not production screenshots.

| Surface | Evidence |
|---|---|
| Login desktop, light | [1366px](login-light-1366.jpg) |
| Login mobile, dark | [390px](login-dark-390.jpg) |
| GPA goal overview | [1366px](planner-light-1366.jpg) |
| Three weighted scenarios | [desktop](plans-light-1366.jpg) / [mobile dark](plans-dark-390.jpg) |
| Social preview | [1200 × 630 JPEG](../../assets/unigrade-social-banner.jpg) |

## Results

- `npm test`: 51 regression checks, 2 focus checks, 13 node:test cases (including 500 generated GPA planner inputs).
- Chromium access flow: widths 320, 390, 820, 1366, light/dark; simulated Google popup cancellation, loading and retry; offline status; Guest entry; GPA scenario lock and unreachable result; separate GPAX target; navigation to dashboard, subjects, analytics, calendar and settings; horizontal overflow and uncaught page errors checked. Reduced-motion mode tested in dark cases.
- After adjusting scenario diversity and screenshots, retested 390/1366 light and dark.
- Additional mock REG journey: 320, 390, 600, 820, 901, 1024, 1181, 1366; onboarding, choosing terms, import preview, duplicates and updates, analytics, settings search.
- Social JPEG inspected at actual 1200×630; Open Graph and Twitter metadata point to its versioned URL.
- The production public login was inspected and showed the prior implementation. No merge/deployment was performed by this work.

## Limits / follow-up

- Google sign-in and BUU REG were mocked, not tested with real credentials or actual Firebase/REG services.
- Firebase rules/authorization, serverless rate limits and session expiration still need staging integration tests. Live cross-device syncing, actual PWA installation and update, assistive technology beyond keyboard checks, and real social crawler cache refresh are not verified.
- Legacy archived design assets are verified against current runtime references. Existing historical browser-profile directories were not copied or inspected because they may contain sensitive state; deployment exclusions were added for review, but no live hosting check was performed. Review repository access and cleanup separately.
