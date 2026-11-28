# ASCII Studio

ASCII Studio is a local-only web app that turns an image into colored ASCII art. Upload an
image, tune the sampling resolution, tone, character ramp, and colors, watch the preview update
live, then export the result as a PNG. Everything — decoding, sampling, luminance and color
maths, canvas drawing, and PNG encoding — happens in your browser via `<canvas>`. Images are
read from disk into memory and **never leave the machine**: there is no backend, no network
API, no telemetry, and no persistence beyond the current tab.

## Requirements

- **Node.js 20 or newer**
- npm (bundled with Node)
- pm2, only if you want the supervised-server workflow below

## Setup

1. **Install dependencies.**

   ```bash
   npm install
   ```

2. **Copy the example configs.** The repository ships `.example` files so that local ports,
   hosts, and paths never get committed; the real files are gitignored.

   ```bash
   copy vite.config.ts.example vite.config.ts
   copy ecosystem.config.cjs.example ecosystem.config.cjs
   ```

   On macOS/Linux use `cp`:

   ```bash
   cp vite.config.ts.example vite.config.ts
   cp ecosystem.config.cjs.example ecosystem.config.cjs
   ```

   **This step is required.** Without `vite.config.ts` the React plugin is never registered,
   so `npm run build` fails, and `npm run test:e2e` cannot boot its server.
   `npm run dev` and `npm run build` run `scripts/preflight.mjs` first and stop with a reminder
   if the file is missing. `ecosystem.config.cjs` is only needed for the pm2 workflow.

3. **Start the dev server.**

   ```bash
   npm run dev
   ```

   Open **http://localhost:5173/ascii/** — Vite's default port, with the app served under the
   `/ascii/` base path. The example config sets `strictPort`, so an explicit `--port` fails
   loudly instead of drifting to another port.

### LAN / phone access

The example config binds `127.0.0.1` (IPv4 loopback) only. To reach the dev server from a phone
on the same network, pass a host and port on the command line — `--host` overrides that bound
address:

```bash
npm run dev -- --host --port 2710
```

Then open `http://<your-ip>:2710/ascii/` on the phone; with `--host` and the default port the
URL would be `http://<your-ip>:5173/ascii/`. Find your address with `ipconfig` (IPv4 of the
active adapter). Windows needs an inbound firewall rule for the port you chose, on the active
network profile — Windows Defender Firewall usually asks the first time, otherwise add a rule
under *Advanced settings → Inbound Rules*.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server at http://localhost:5173/ascii/ |
| `npm run typecheck` | Type-check with `tsc --noEmit` |
| `npm run test` | Run the Vitest suite once (`vitest run`) |
| `npm run build` | Type-check, then build the production bundle into `dist/` |
| `npm run preview` | Serve the production build at http://localhost:2714/ascii/ (runs beside the dev server) |
| `npm run test:e2e` | Run the Playwright end-to-end suite (its own server on port 2712) |

`npm run preview` serves `dist/` under the same `/ascii/` base on port 2714, so it can run
alongside the dev server (5173 with the example config, 2710 on this machine).

`npm run dev` and `npm run build` have `predev`/`prebuild` hooks that run
`scripts/preflight.mjs`, which fails with a copy-the-example reminder when `vite.config.ts` is
missing.

A change is only done when `typecheck`, `test`, and `build` all pass; UI-affecting changes also
need the end-to-end suite below.

## End-to-end tests

Install Playwright's Chromium once per machine, then run the suite:

```bash
npx playwright install chromium
npm run test:e2e
```

The suite covers upload and validation errors, the crop dialog (open, move, resize, apply,
cancel/Esc, percent fields), export PNG dimensions checked against the size label, and the
touch crop flow in a Pixel 7 viewport (`mobile-chromium`). The desktop project drives a mouse;
the mobile project drives real touch events, including a CDP touch drag on a crop handle.

Playwright boots its own Vite server on **port 2712** with `reuseExistingServer: false`, so the
suite never reuses the developer's dev-server port (5173 by default) or any other port; a
server already listening on 2712 fails the run instead of being trusted.

`test-results/` and `playwright-report/` are generated and gitignored.

## Run with pm2

pm2 supervises the dev server so it restarts if it exits. The pm2 config is a local copy of the
example file:

```bash
npm install
copy ecosystem.config.cjs.example ecosystem.config.cjs
pm2 start ecosystem.config.cjs
```

Then open the URL Vite prints — **http://localhost:5173/ascii/** with the example defaults. To
bind another port or expose the server on the LAN, put the flags in `args`, e.g.
`args: '--host --port 2710'`.

On this machine `ecosystem.config.cjs` leaves `args` empty and the local `vite.config.ts` pins
the port and base instead, so the supervised server answers at
**http://localhost:2710/ascii/**. A reverse proxy on port 80 forwards `/ascii/` to it, so the
app is also reachable at **http://localhost/ascii/**.

`ecosystem.config.cjs` is gitignored on purpose: local ports, hosts, and paths stay out of the
repository. Only `ecosystem.config.cjs.example` is committed.

| Command | What it does |
| --- | --- |
| `pm2 list` | Show `ascii-studio` and its status/restart count |
| `pm2 logs ascii-studio` | Stream the dev server output |
| `pm2 restart ascii-studio` | Restart the supervised server |
| `pm2 stop ascii-studio` | Stop it without removing it from the list |
| `pm2 delete ascii-studio` | Stop it and remove it from the list |

The config is `ecosystem.config.cjs` rather than `.js` because `package.json` sets
`"type": "module"`, which would make pm2's `require()` fail with `ERR_REQUIRE_ESM`.

pm2 supervises the **dev** server here; to supervise the production build instead, run
`npm run build` and point `script` at Vite with `args: 'preview'`.

Surviving a reboot additionally needs a Windows pm2 startup helper — `pm2 save` alone only
persists the process list.

## How to use

1. **Upload** — click the drop zone or drag an image onto it. Supported formats are PNG, JPEG,
   WebP, and GIF, up to 20 MB.
2. **Adjust** — the editor opens on the image. Move the sliders and change the character set or
   colors; the preview redraws in the next animation frame. *Reset settings* restores the
   defaults.
3. **Crop** — in the **Crop** panel, tap **Crop image…** to open the crop dialog. Drag inside
   the frame to move it, drag any of the 8 handles (corners and edge midpoints) to resize, or
   drag outside the frame to start a new one. **Apply** commits the frame, while **Cancel** or
   Esc discards it; **Reset to full image** restores the frame inside the dialog. The X/Y/W/H
   fields set the same box in percent, and the panel's **Reset crop** restores the full image.
   Cropping is non-destructive: it only changes which pixels the ASCII grid samples, and it is
   part of the settings, so **Reset settings** clears it too.
4. **Export** — **Export PNG** downloads a 1× canvas; **Export 2×** renders the same grid at
   double the font size and canvas dimensions. Files are named `ascii-<source-name>.png`, so
   `photo.jpg` becomes `ascii-photo.png`.
5. **Change image** in the header returns to the upload page.

## Parameters

All values are read from `src/core/params.ts` and `src/core/charset.ts`.

| Parameter | Range / values | Effect |
| --- | --- | --- |
| Columns | 20–240 (default 100) | Horizontal sampling resolution, i.e. glyphs per row. Rows are derived. |
| Crop | normalized region (`x`, `y`, `width`, `height` in 0–1; default full frame), minimum 2% per axis | Which part of the source is sampled. The output stays `columns` glyphs wide; its row count follows the crop's aspect ratio, so cropping changes the output dimensions. |
| Font size | 4–72 px (default 12) | Glyph cell height; cell width comes from the measured `M` advance. |
| Brightness | −100 … 100 (default 0) | Shifts cell luminance before the ramp lookup. |
| Contrast | −100 … 100 (default 0) | Expands or compresses luminance around mid-gray. |
| Gamma | 0.2–3 (default 1) | Power curve applied to luminance; 1 is identity. |
| Saturation | 0–2 (default 1) | Pulls glyph RGB toward gray (0) or boosts it (2). |
| Character set | Classic, Blocks, Minimal, Detailed, Binary | Ramp used to map luminance to a glyph. |
| Invert ramp | on / off | Reverses the ramp direction (light areas pick dense glyphs and vice versa). |
| Color mode | Source colors / Single color | Use each cell's RGB, or a single glyph color. |
| Glyph color | hex (default `#e8e8e8`) | Glyph color in Single color mode. |
| Background | hex (default `#0d0d10`) | Canvas fill painted behind the glyphs. |

Character sets:

| Name | Ramp |
| --- | --- |
| Classic | ` .:-=+*#%@` |
| Blocks | ` ░▒▓█` |
| Minimal | ` .:+#@` |
| Detailed | 69-character ramp from space and punctuation up to dense symbols |
| Binary | ` 01` |

## How it works

1. **Cell geometry** — `measureCell` measures the font's `M` advance on a scratch canvas; the
   cell is that wide and `fontSize` tall. Rows are
   `round(columns × (imageHeight / imageWidth) × (cellW / cellH))`, using the sampled region's
   pixel dimensions; it corrects the optical aspect ratio because glyphs are taller than they
   are wide.
2. **Downscale and sample** — only the cropped source region is drawn into a `columns × rows`
   canvas with high-quality smoothing, so each target pixel is one cell's average color. Rows
   are computed from the crop's pixel aspect, not the full image's, so a narrow selection keeps
   its proportions.
3. **Glyph selection** — Rec. 709 luminance (`0.2126R + 0.7152G + 0.0722B`) is adjusted by
   brightness, contrast, and gamma, then mapped linearly onto the selected character ramp
   (`invert` reverses the index).
4. **Glyph color** — per-cell RGB is kept (saturation and brightness applied), or replaced by
   the single glyph color in mono mode.
5. **Render and export** — the renderer fills the background and calls `fillText` once per
   cell; export scales the font and canvas, then encodes the result with `canvas.toBlob` as
   PNG.

## Project layout

```
AGENTS.md  package.json  tsconfig.json  index.html  README.md
vite.config.ts.example         portable Vite config (copy to vite.config.ts)
ecosystem.config.cjs.example   portable pm2 config (copy to ecosystem.config.cjs)
playwright.config.ts           Playwright projects and the suite's own server (port 2712)
scripts/preflight.mjs          fails dev/build when vite.config.ts is missing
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
    __tests__/                 Vitest specs for the pure modules
  features/upload/             UploadPage.tsx, useImageUpload.ts, upload.css
  features/editor/             EditorPage.tsx, AsciiPreview.tsx, ControlPanel.tsx,
                               CropDialog.tsx, CropSurface.tsx, CropPanel.tsx, cropMath.ts,
                               ExportBar.tsx, useEditorSettings.ts, editor.css
```

`vite.config.ts` and `ecosystem.config.cjs` are local, gitignored copies of the `.example`
files — they are intentionally absent from a fresh clone.

Architecture, layering, TypeScript/React/style rules, and the definition of done are binding
and documented in [`AGENTS.md`](./AGENTS.md). The engine in `src/core` is framework-agnostic
and is the only place pixel work belongs.

## Manual acceptance checklist

Automated checks cover the pure engine only; browser behavior must be verified by hand:

- [ ] `npm run dev`, open http://localhost:5173/ascii/ — the upload page renders.
- [ ] Upload any PNG or JPEG (click and drag/drop both paths) — the editor opens and shows the
      file name and dimensions.
- [ ] Move **Columns**, **Font size**, **Brightness**, **Contrast**, **Gamma**, and
      **Saturation** — each change visibly updates the preview.
- [ ] Switch the **character set** between all five ramps and toggle **Invert ramp** — the
      glyphs change accordingly.
- [ ] Select **Single color** — the glyphs are recolored to the glyph color; changing **Glyph
      color** updates them. (Source colors restores per-cell RGB.)
- [ ] Change **Background** — the area behind the glyphs changes color.
- [ ] **Export PNG** downloads `ascii-photo.png` matching the shown 1× size.
- [ ] **Export 2×** downloads an image at exactly double the 1× width and height.
- [ ] **Change image** returns to the upload page; uploading a different file works afterwards.
- [ ] Try an unsupported or oversized file — a readable error appears, with no silent failure.
- [ ] Tap **Crop image…** — the crop dialog opens with the frame at the current crop.
- [ ] Drag inside the frame — it moves without resizing; drag any of the 8 handles — it resizes.
- [ ] Drag outside the frame — a new frame is started from that point.
- [ ] **Apply** — the dialog closes, the preview redraws, and the output-size readout updates to
      the new dimensions.
- [ ] Reopen and drag the frame, then **Cancel** (or press Esc) — the preview and readout are
      unchanged, and **Reset to full image** only affects the frame inside the dialog.
- [ ] After cropping, **Export PNG** contains only the cropped area.
- [ ] Type X/Y/W/H percentages — the drawn box matches the inputs.
- [ ] **Reset crop** restores the full frame.
- [ ] On a real phone, the dialog opens, the frame moves and resizes under one finger, and
      **Apply** updates the preview.
- [ ] **Change image**, then upload again — the crop starts at the full frame.
