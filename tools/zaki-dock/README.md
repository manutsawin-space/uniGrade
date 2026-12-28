# Mobile GlassNav adapter

Uses the published [@zakisheriff/liquid-glass](https://www.npmjs.com/package/@zakisheriff/liquid-glass) 5.0.1 GlassNav component under MIT, with an isolated React build. The adapter in `entry.jsx` passes UniGrade's trusted static icons and labels to GlassNav and delegates navigation to the original buttons. No account or grade calculations are replaced.

## Rebuild

From this directory, use Node 24 and run:

```sh
npm ci
npm run build
```

Commit the resulting JS, CSS and license notices under `vendor/`. Dependencies are pinned in the local lockfile; production serves the vendored files without a CDN or a separate React app. The combined JS and CSS transfer is approximately 164 KB gzip, loaded only when eligible. Non-mobile, reduced-effects, privacy mode, and failed loading use the existing navigation. This is a web implementation, not an Apple native API.

## Test

From the root, install Playwright separately as described in the main README, start a static server on port 8856 and run `node tests/browser-zaki-dock.cjs`. Tests use mocked Firebase and synthetic data. Chromium software WebGL is useful for regression testing, but is not a replacement for physical iOS Safari testing.
