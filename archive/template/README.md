# UniGrade design archive / templates

Historical **design-only** material retained for reference. None of these files is imported by the current application shell, service worker, JavaScript modules or manifest. Do not deploy this directory as part of the app.

| Material | Source / usage |
|---|---|
| `login-tide.html.txt`, `login-tide.css.txt` | Login before the access redesign; snippets collected from the previous markup and Burapha styles. CSS snippets are reference fragments, not a standalone sheet. |
| `login-study.css` | The retired PWA study-login stylesheet fragment. |
| `assets/` | Previous beach, mascot, logo, and login visuals no longer referenced by active source; previous social banner is preserved byte-for-byte. |
| `liquid-glass.css` | Retired stylesheet (the separately loaded `liquid-glass.js` remains in the app). |
| `social-banner-source.html.txt` | Editable source for the new 1200 × 630 social image. Copy to a temporary HTML file at repository root, serve locally, wait for fonts, and screenshot at 1200 × 630. |
| `pdf-export.html.txt`, `pdf-report.css.txt` | Previous export controls and green report styling, from commit `12b1ac990a9a9c45d5f1da5b1e3518a96d2bfe9d`. Use only as design references; the live preview and export code use the new shared A4 layout. |

For exact historical context use commit `ee6bad16296103fbda44ded102d4371f9c3c861e`. To reuse an old design, copy selected markup/style/asset into a new component, update relative asset paths, preserve active auth button IDs and event handling, and rerun browser/keyboard and PWA-cache tests. Do not replace current authentication or grade logic with archived fragments.

No browser profiles, data backups, credentials or account exports have been moved into the archive. Historical work directories that could contain sensitive state require a separate privacy/security cleanup.

### Legacy CSS snapshot
The `legacy-css/` subfolder contains the eight original public stylesheet files in their pre-consolidation form (PR #9, commit dd3d820). The current shell loads `legacy-base.css`, `legacy-features.css`, and `legacy-layout.css` in the same cascade order. Original root URLs remain as transitional compatibility for old installations pending browser/PWA migration qualification. The archive is not loaded or published. To reuse a style, consult the original section marker in the active bundle and migrate it to the relevant design-system or view stylesheet; avoid adding a duplicate override. No student data is present in these CSS snapshots.
