# AGENTS.md — Engineering Rules for ASCII Studio

This file is the authoritative engineering guide for every agent working in this repository.
If a rule here conflicts with a task description, this file wins. Do not deviate silently:
state the conflict and resolve it before writing code.

## 1. Project

ASCII Studio is a **local-only** web app that converts a user-supplied image into colored
ASCII art. The user uploads an image, tunes parameters (grayscale, brightness, contrast,
gamma, saturation, font size, column count, character set, invert, glyph colors), previews
the result live, and exports a PNG. Everything runs in the browser: images are decoded and
processed through `<canvas>` / `ImageData` and never leave the machine. There is no backend,
no network API, no telemetry, and no persistence beyond the current tab. The dev server uses
Vite's default port (5173) unless the local, gitignored `vite.config.ts` overrides it; that
local copy also sets `base: '/ascii/'`, so the app is served under that prefix, not at the
origin root.

## 2. Commands

Run from the repository root.

| Command | Purpose |
| --- | --- |
| `npm install` | Install dependencies |
| `npm run dev` | Start the dev server at http://localhost:5173/ascii/ |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test` | `vitest run` (one-shot, no watch) |
| `npm run build` | `tsc --noEmit && vite build` |
| `npm run preview` | Serve the production build at http://localhost:2714/ascii/ (runs beside the dev server) |
| `npm run test:e2e` | Playwright end-to-end suite (owns port 2712, boots its own Vite server) |

UI-affecting changes must also pass `npm run test:e2e`; `npx playwright install chromium` is
needed once per machine.

`vite.config.ts` and `ecosystem.config.cjs` are **local, gitignored copies** of the committed
`vite.config.ts.example` and `ecosystem.config.cjs.example`. A fresh clone must copy them
before building or running the browser suite. `predev` and `prebuild` run
`scripts/preflight.mjs`, which stops with a copy-the-example reminder when `vite.config.ts` is
missing.

pm2 supervision — `ecosystem.config.cjs` (a local copy of `ecosystem.config.cjs.example`) is
the only pm2 entry point:

- `pm2 start ecosystem.config.cjs` — start the dev server under pm2
- `pm2 list` — show `ascii-studio` status, PID, and restart count
- `pm2 logs ascii-studio` — stream its output
- `pm2 restart ascii-studio` — restart the supervised process
- `pm2 stop ascii-studio` — stop it; `pm2 delete ascii-studio` removes it from the list

On this machine the local `vite.config.ts` pins `server.port` to **2710** and `base` to
`/ascii/`, so the supervised server listens at http://localhost:2710/ascii/ (the bare
`http://localhost:2710/` redirects there). The port-80 reverse proxy in the sibling
`home-dashboard` repository forwards `/ascii/` unchanged, so the app is reachable at
http://localhost/ascii/.

**Definition of done:** a change is only complete when all three pass:

```
npm run typecheck
npm run test
npm run build
```

Do not report a task as finished if any of them fails. Never silence a failure by
loosening `tsconfig.json`, adding `skipLibCheck`-style escapes, or deleting tests.

## 3. Architecture & layering

Fixed tree — do not add top-level directories without approval:

```
AGENTS.md  package.json  tsconfig.json  index.html  README.md
vite.config.ts.example         portable Vite config (copied to gitignored vite.config.ts)
ecosystem.config.cjs.example   portable pm2 config (copied to gitignored ecosystem.config.cjs)
scripts/preflight.mjs          checks vite.config.ts exists before dev/build
playwright.config.ts           Playwright projects and the suite's own server (port 2712)
e2e/                           end-to-end specs: upload, crop, mobile, export
  helpers.ts                   upload, canvas signature, crop readers, generated sample PNG
src/
  main.tsx                     React root
  App.tsx                      view switch: no session -> UploadPage, session -> EditorPage
  state/session.tsx            SessionProvider + useSession
  styles/tokens.css            CSS custom properties
  styles/global.css            reset + shared primitives
  core/                        engine: types params charset color geometry crop
                               measure sample buildGrid render export imageLoader index
    __tests__/
  features/upload/             UploadPage.tsx, upload.css
  features/editor/             EditorPage.tsx, AsciiPreview.tsx, ControlPanel.tsx,
                               CropDialog.tsx, CropPanel.tsx, CropSurface.tsx, cropMath.ts,
                               ExportBar.tsx, useEditorSettings.ts, editor.css
```

Dependency direction (enforceable):

- `src/core` is the engine. It **must never** import React, `src/features/**`, `src/state/**`,
  or `src/styles/**`. It may import from `src/core` and browser globals only.
- `src/features/**` may import from `src/core/**` and `src/state/**`.
- **Features must never import each other.** `upload` does not import `editor`, and vice
  versa. Cross-feature composition happens in `App.tsx`.
- `App.tsx` is the only place that decides which page renders (no session → `UploadPage`,
  session → `EditorPage`). Nothing else may branch on page-level state.
- No router. No state management library. No UI/component library. React context + hooks
  only.

### Core engine contract (high level)

The engine is a pure pipeline: image → params → grid → glyphs.

1. **Sampling grid** is `columns x rows`. Rows are derived so the optical aspect ratio is
   preserved:
   `rows = round(columns * (imageHeight / imageWidth) * (cellW / cellH))`
   where `cellW`/`cellH` are the glyph cell width/height in pixels.
2. **Luminance → charset index.** Each cell's pixels are averaged, luminance (Rec. 709
   weights) is adjusted by brightness/contrast/gamma, then mapped linearly onto the
   character set; `invert` reverses the mapping.
3. **Per-cell RGB becomes the glyph color.** Saturation is applied per cell; grayscale mode
   collapses RGB to the luminance value. Cells are emitted as glyph + color, and the
   renderer paints them onto the canvas.
4. `src/core/index.ts` is the public surface of the engine. Features import from `core`,
   not from deep internal paths, unless the internal module is the documented entry point.
5. **Cropping.** `AsciiParams.crop` is a normalized `CropRect` (`x`/`y`/`width`/`height` in
   0–1). `normalizeCrop` is the single clamping authority: `CROP_MIN_SIZE = 0.02` per axis and
   the rect is always in-bounds (`x + width ≤ 1`). `resolveCropPixels` converts that to an
   integer source region that is always at least 1 px and never leaves the bitmap;
   `sampleImage` draws only that region, and `computeRows` is fed the **crop's** pixel width
   and height so the optical aspect ratio stays correct. Export inherits the crop because it
   renders the same grid. The frame is edited in a modal (`CropDialog`), and nothing is
   committed until Apply.

The core is framework-agnostic: no React, no DOM event handling, no `window` access except
canvas APIs explicitly isolated in the render/export modules.

## 4. TypeScript rules

- `strict` is on and stays on.
- **No `any`** — use `unknown` and narrow, or model the shape.
- **No `@ts-ignore`** / `@ts-expect-error` as a way to hide real errors.
- **No non-null assertions (`!`)** on values that can be absent; handle the absent case.
- Prefer **discriminated unions** over boolean flag soup for state variants.
- Props are `readonly` (`interface Props { readonly value: string }`).
- Type-only imports use `import type { X } from '...'` — `verbatimModuleSyntax` is on, so
  a value import used only as a type is a build error.
- Exported functions declare explicit return types.
- Prefer `const` and immutable data; avoid mutating function arguments.

## 5. React rules

- **Function components only.** No class components.
- **One component per file**, file named exactly like the component (`AsciiPreview.tsx`
  exports `AsciiPreview`).
- Hooks are named `useXxx` (`useEditorSettings`, `useSession`).
- **No business logic in JSX.** Compute in the component body or a hook; JSX only renders.
- Effects must clean up what they start: cancel `requestAnimationFrame`, revoke object URLs,
  `disconnect()` observers, remove listeners. An effect that allocates without cleanup is a
  bug.
- **Derive state; never duplicate it.** If a value can be computed from props/state, compute
  it. Do not mirror props into state and then sync them.
- Keep component bodies small; extract hooks when a body exceeds roughly a screen of logic.

## 6. Styling rules

- **Dark theme** by default.
- All colors, spacing, radii, shadows, and font sizes come from CSS custom properties
  declared in `src/styles/tokens.css`. Do not hardcode hex colors or magic pixel values in
  feature CSS; add a token instead.
- Each feature owns its own `.css` file, imported by that feature's root component only
  (`features/editor/editor.css` imported by `EditorPage.tsx`).
- The only globally shared classes are: `.btn`, `.btn--primary`, `.btn--ghost`, `.card`,
  `.sr-only`. Anything else is feature-scoped.
- **No inline `style`** except computed canvas dimensions (width/height derived from the
  grid) and the crop dialog's runtime geometry: the frame box (`left`/`top`/`width`/`height`
  as percentages) and the crop image box (pixel `width`/`height` from the measured contain fit,
  which keeps the wrapper box equal to the drawn image rect).
- Interactive touch targets must be at least 44×44 px; a visible affordance may be smaller
  (the crop handles use a 14 px dot inside a 44 px hit box).
- Class names are **kebab-case and prefixed by feature**: `editor-`, `upload-`. BEM-style
  suffixes (`editor-panel__label`) are allowed after the prefix.
- Never target another feature's classes.

## 7. Naming

| Kind | Convention | Example |
| --- | --- | --- |
| Component file | `PascalCase.tsx` matching the export | `ControlPanel.tsx` |
| Module | `camelCase.ts` | `imageLoader.ts` |
| Test file | `*.test.ts` colocated under `src/core/__tests__/` | `charset.test.ts` |
| Module-level constant | `SCREAMING_SNAKE_CASE` | `DEFAULT_CHARSET` |
| CSS file | `camelCase` or feature name | `editor.css` |
| CSS class | feature-prefixed kebab-case | `editor-controls` |

Booleans read as questions: `isLoading`, `hasError`, `canExport`. Functions are verbs:
`buildGrid`, `sampleImage`, `clampParams`. Types are nouns in `PascalCase`; no `I` prefix.

## 8. Error handling

- User-facing failures (bad file type, decode failure, unsupported image, export failure)
  become a readable message rendered in the UI. No silent failures.
- **Never swallow an error in an empty `catch`.** Either handle it, rethrow it, or convert
  it into a user-facing message. A `catch` block must do something observable.
- **Never `console.log` in shipped code paths.** No debug logging left behind. If a
  diagnostic is genuinely needed, surface it in the UI or return it as data.
- Validate at the boundary (file input, decode, params) and keep the core trusting its
  inputs once normalized.

## 9. Performance

- Canvas redraws are **coalesced in `requestAnimationFrame`**: a parameter change schedules
  one frame, not one synchronous redraw per keystroke.
- Heavy pixel work (sampling, luminance, color maths, grid building) lives in `src/core`,
  never in render bodies or JSX expressions.
- Avoid per-frame allocations in loops: reuse typed arrays and buffers where practical;
  do not build a new `ImageData` per cell.
- Guard expensive work behind the params actually changing — compare previous vs next
  values and skip the pipeline when they are equal.
- Downsample with `drawImage` rather than reading full-resolution pixels when the target
  grid is small.

## 10. Testing

- Every **pure function** in `src/core` (color maths, geometry, charset mapping, parameter
  clamping/normalization) has a Vitest spec under `src/core/__tests__/`.
- Test files are `*.test.ts` and run in the Node environment (`environment: 'node'`).
- **Browser-only canvas modules are not unit-tested** (`render`, `export`, `imageLoader`,
  `measure` where they require a real DOM/canvas). Do not mock canvas wholesale to force a
  green test.
- Component tests are not required and must not be added without approval.
- Tests assert behaviour, not implementation details; no snapshot tests of canvas output.
- Crop maths are covered in `src/core/__tests__/crop.test.ts` (clamping in `normalizeCrop`,
  pixel resolution in `resolveCropPixels`). `features/editor/cropMath.ts` is UI geometry and
  has no spec.

### End-to-end

- The browser suite is **Playwright**; specs live in `e2e/` and run via `npm run test:e2e`.
- One project per viewport: `chromium-desktop` at 1280×900 and `mobile-chromium` with real
  touch support (`devices['Pixel 7']`). A spec that needs touch belongs to the mobile project;
  a spec that needs a mouse belongs to the desktop project.
- The suite **owns port 2712** and boots its own Vite server (`reuseExistingServer: false`).
  It must never reuse the developer's dev-server port (5173 by default) or any other port; a
  stale server on 2712 must fail the run instead of serving a different app.
- Assertions must observe **real state**: DOM text (readout, labels), the crop frame's inline
  percentages, canvas pixels (via the preview signature), and downloaded PNG bytes. Do not
  assert on React internals or mock the canvas.
- **No `waitForTimeout` as a synchronisation device.** Wait on observable state with
  `expect.poll`, locator assertions, `waitForEvent`, or an awaited `requestAnimationFrame`.
- The specs are outside `tsconfig.json`'s `include`, so `npm run typecheck` does not cover
  them; Playwright compiles them with its own transformer. Follow the same TypeScript rules.

## 11. Code hygiene

- Prefer files **under ~200 lines**; split by responsibility when they grow.
- Single responsibility per module and per component.
- **No dead code, no commented-out code, no `TODO`/`FIXME` left behind** in a delivered change.
- Comments explain **why**, not what. If the code needs a "what" comment, rename instead.
- No unused exports, imports, or parameters (`noUnusedLocals`/`noUnusedParameters` enforce
  the obvious cases).
- Keep diffs focused; do not reformat unrelated files.
- **Never run a wildcard delete** (`Remove-Item *`, `Remove-Item ascii-*`, `*.png`, etc.)
  in the repository root or anywhere inside it. Delete only explicit, fully-qualified
  paths, and only files you created in the temp directory.

## 12. Dependencies

- **No new dependency without explicit approval.** This includes dev tooling.
- Runtime dependencies are limited to **`react` and `react-dom`**. Full stop.
- Dev dependencies are limited to the current toolchain: `vite`, `@vitejs/plugin-react`,
  `typescript`, `@types/react`, `@types/react-dom`, `vitest`, `@playwright/test`. Playwright's
  browsers are installed with `npx playwright install chromium`, not as npm dependencies. Do
  not add `@types/node`, ESLint, Prettier, Tailwind, CSS frameworks, component libraries,
  routers, state libraries, canvas/image libraries, or any other test tooling.
- If a dependency seems necessary, stop and report why instead of installing it.

## 13. Assets & secrets

- **Never commit secrets** or `.env` files; there is no secret handling in this app.
- The repository commits **no image binaries**. Test imagery is generated in code — the
  end-to-end suite decodes a base64 PNG constant in `e2e/helpers.ts`. Do not add binary
  assets without approval.
