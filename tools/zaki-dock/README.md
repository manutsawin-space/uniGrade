# Mobile GlassNav adapter

Uses the published [@zakisheriff/liquid-glass](https://www.npmjs.com/package/@zakisheriff/liquid-glass) 5.0.1 GlassNav component under MIT, with an isolated React build. The adapter in `entry.jsx` passes UniGrade's trusted static icons and labels to GlassNav and delegates navigation to the original buttons. No account or grade calculations are replaced.

## Rebuild

From this directory, use Node 24 and run:

```sh
npm ci
npm run build
```

Commit the resulting JS, CSS and license notices under `vendor/`. Dependencies are pinned in the local lockfile; production serves the vendored files without a CDN or a separate React app. The combined JS and CSS transfer is approximately 164 KB gzip, loaded only when eligible. Non-mobile, reduced-effects, privacy mode, and failed loading use the existing navigation. This is a web implementation, not an Apple native API.

## Mobile performance tuning

The isolated build applies three guarded replacements to the pinned upstream module: cap optical raster resolution at 1.5× (instead of 3×), shorten the lens settle/follow spring, and shorten its release hold. DOM icons/text still render at the device's native resolution; the optical layer alone trades a little sharpness for lower GPU cost. The build fails if these patches no longer match or are not applied. The app avoids animating the entire route while the mobile glass dock is active, and the adapter avoids duplicate React renders. Fallback/desktop motion is unchanged. The enhancement stages at zero opacity and hidden visibility, while the fallback remains usable. Readiness is based on committed, measurable tab buttons rather than WebGL intro opacity (a hidden stage may pause WebKit rendering). The original Zaki DOM and lens remain active; a CSS pill keeps icons readable until its optical canvas is laid out. A single container attribute swaps the two surfaces in the same paint; both are excluded from the glass mirror so the loading fallback cannot be reflected as a second dock.

## Test

From the root, install Playwright separately as described in the main README, start a static server on port 8856 and run `node tests/browser-zaki-dock.cjs`. Run `node tests/browser-zaki-performance.cjs` for an informational touch timing comparison at 390px and DPR 3; results depend on hardware and software rendering. Tests use mocked Firebase and synthetic data. Chromium software WebGL is useful for regression testing, but is not a replacement for physical iOS Safari testing.
