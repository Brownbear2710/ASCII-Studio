import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'

export const SAMPLE_NAME = 'sample.png'

// 120x80 RGB PNG generated once and kept as source so the repo ships no binary assets.
const SAMPLE_PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAHgAAABQCAIAAABd+SbeAAAAqklEQVR42u3QMQ0AIAwAsAnbjYjp5OZGBGKwsSVNqqBxM8fJXeOEaNGiRYsWLVq0aNGiRYsWLVq0aNGiRYsWLVq0aNGiRYsWLVq0aNGiRYsWLVq0aNGiRYsWLVq0aNGiRYsW3TA6647zzhpHtGjRokWLFi1atGjRokWLFi1atGjRokWLFi1atGjRokWLFi1atGjRokWLFi1atGjRokWLFi1atGjRokWLbugDht02K1bF0mYAAAAASUVORK5CYII='

export function samplePngBuffer(): Buffer {
  return Buffer.from(SAMPLE_PNG_BASE64, 'base64')
}

const PREVIEW_CANVAS = '.editor-preview__canvas'

export interface SyntheticFile {
  readonly name: string
  readonly mimeType: string
  readonly buffer: Buffer
}

export interface PreviewSignature {
  readonly width: number
  readonly height: number
  readonly checksum: number
  readonly glyphRatio: number
}

/**
 * Drives the hidden file input. Playwright sets files on it directly, so the visible
 * dropzone button never needs to open a native picker.
 */
export async function selectFile(page: Page, file: string | SyntheticFile): Promise<void> {
  await page.setInputFiles('input[type=file]', file)
}

function sampleFixture(name: string, mimeType: string): SyntheticFile {
  return { name, mimeType, buffer: samplePngBuffer() }
}

/**
 * Uploads the in-memory sample (or a same-byte copy under a different name/MIME type) and
 * waits until the editor has actually painted the grid.
 */
export async function uploadSample(
  page: Page,
  name?: string,
  mimeType?: string,
): Promise<void> {
  await selectFile(
    page,
    sampleFixture(name ?? SAMPLE_NAME, mimeType ?? 'image/png'),
  )

  await expect
    .poll(async () => {
      const canvas = page.locator(PREVIEW_CANVAS)
      if ((await canvas.count()) === 0) return 0
      return canvas.evaluate((element) => (element as HTMLCanvasElement).width)
    })
    .toBeGreaterThan(100)
}

export async function previewSignature(page: Page): Promise<PreviewSignature> {
  return page.locator(PREVIEW_CANVAS).evaluate((element) => {
    const canvas = element as HTMLCanvasElement
    const context = canvas.getContext('2d')
    if (context === null) {
      throw new Error('The preview canvas has no 2D context.')
    }

    // These live inside the evaluate body because only this closure crosses into the page.
    const stride = 4
    const tolerance = 8
    const background = { r: 13, g: 13, b: 16 }
    const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height)
    let hash = 0
    let total = 0
    let glyphs = 0

    for (let y = 0; y < height; y += stride) {
      for (let x = 0; x < width; x += stride) {
        const index = (y * width + x) * 4
        const r = data[index]
        const g = data[index + 1]
        const b = data[index + 2]
        hash = (Math.imul(hash, 31) + r * 3 + g * 5 + b * 7) | 0
        total += 1
        if (
          Math.abs(r - background.r) > tolerance ||
          Math.abs(g - background.g) > tolerance ||
          Math.abs(b - background.b) > tolerance
        ) {
          glyphs += 1
        }
      }
    }

    return {
      width: canvas.width,
      height: canvas.height,
      checksum: hash >>> 0,
      glyphRatio: total === 0 ? 0 : glyphs / total,
    }
  })
}

export async function readCropReadout(page: Page): Promise<string> {
  const readout = page.locator('.editor-crop-panel__readout')
  await expect(readout).toBeVisible()
  return (await readout.innerText()).trim()
}

export interface CropFrame {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}

/**
 * Reads the draft frame from its inline style, so the assertions observe the geometry the
 * crop surface actually renders rather than a recomputed copy of the crop state.
 */
export async function readCropFrame(page: Page): Promise<CropFrame> {
  return page.locator('.crop-dialog__frame').evaluate((element) => {
    const { style } = element
    return {
      left: Number.parseFloat(style.left),
      top: Number.parseFloat(style.top),
      width: Number.parseFloat(style.width),
      height: Number.parseFloat(style.height),
    }
  })
}

export interface CropRegion {
  readonly width: number
  readonly height: number
  readonly sourceWidth: number
  readonly sourceHeight: number
}

const CROP_REGION_PATTERN = /^(\d+)\s*×\s*(\d+)\s*px\s+of\s+(\d+)\s*×\s*(\d+)$/

export async function readCropRegion(page: Page): Promise<CropRegion> {
  const text = await readCropReadout(page)
  const match = CROP_REGION_PATTERN.exec(text)
  if (match === null) {
    throw new Error(
      `The crop readout "${text}" does not contain "<width> × <height> px of <width> × <height>".`,
    )
  }

  return {
    width: Number(match[1]),
    height: Number(match[2]),
    sourceWidth: Number(match[3]),
    sourceHeight: Number(match[4]),
  }
}

/** The preview paints from a requestAnimationFrame, so sampling before it settles reads stale pixels. */
export async function waitForPaintedPreview(page: Page): Promise<void> {
  await expect.poll(async () => (await previewSignature(page)).glyphRatio).toBeGreaterThan(0.01)
}
