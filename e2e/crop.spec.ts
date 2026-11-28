import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import {
  previewSignature,
  readCropFrame,
  readCropReadout,
  readCropRegion,
  uploadSample,
  waitForPaintedPreview,
} from './helpers'

const CROP_BUTTON = 'Crop image…'
const DIALOG = 'dialog.crop-dialog'
const CANVAS = '.crop-dialog__canvas'
const FRAME = '.crop-dialog__frame'
const SE_HANDLE = '.crop-dialog__handle--se'
const READOUT = '.editor-crop-panel__readout'
const RESET_IN_DIALOG = 'Reset to full image'
const RESET_PANEL = 'Reset crop'
const FULL_READOUT = '120 × 80 px of 120 × 80'
const SAMPLE_WIDTH = 120
const SAMPLE_HEIGHT = 80
const SAMPLE_ASPECT = SAMPLE_WIDTH / SAMPLE_HEIGHT

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await uploadSample(page)
})

async function requireBox(locator: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await locator.boundingBox()
  if (box === null) {
    throw new Error('The crop surface is not laid out.')
  }
  return box
}

async function openDialog(page: Page): Promise<void> {
  await page.getByRole('button', { name: CROP_BUTTON }).click()
  await expect(page.locator(DIALOG)).toBeVisible()
  await expect(page.locator(FRAME)).toBeVisible()
}

/** Drags the south-east handle to an absolute share of the surface, as a real pointer would. */
async function resizeWithSeHandle(page: Page, widthRatio: number, heightRatio: number): Promise<void> {
  const canvas = await requireBox(page.locator(CANVAS))
  const start = await seHandlePoint(page)

  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(canvas.x + canvas.width * widthRatio, canvas.y + canvas.height * heightRatio, {
    steps: 3,
  })
  await page.mouse.up()
}

/**
 * The handles sit fully inside the frame, so a sibling can win the pointer on a very shrunken
 * frame. Pick a point whose topmost element really is the SE handle instead of assuming the
 * handle's centre receives it.
 */
async function seHandlePoint(page: Page): Promise<{ x: number; y: number }> {
  const box = await requireBox(page.locator(SE_HANDLE))
  const candidates = [
    { x: box.x + box.width - 5, y: box.y + box.height - 5 },
    { x: box.x + box.width - 5, y: box.y + box.height / 2 },
    { x: box.x + box.width / 2, y: box.y + box.height - 5 },
    { x: box.x + box.width / 2, y: box.y + box.height / 2 },
  ]

  for (const point of candidates) {
    const hit = await page.evaluate(
      ({ x, y }) =>
        document.elementFromPoint(x, y)?.closest('[data-handle]')?.getAttribute('data-handle') ?? null,
      point,
    )
    if (hit === 'se') return point
  }

  throw new Error('No point of the SE handle receives the pointer; a sibling handle covers it.')
}

async function expectFrameNear(page: Page, width: number, height: number): Promise<void> {
  await expect
    .poll(async () => {
      const frame = await readCropFrame(page)
      return Math.abs(frame.width - width) <= 3 && Math.abs(frame.height - height) <= 3
    })
    .toBe(true)
}

async function applyFrame(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Apply' }).click()
  await expect(page.locator(DIALOG)).toBeHidden()
}

test('the crop dialog opens on the full frame and locks page scrolling', async ({ page }) => {
  await openDialog(page)

  expect(await page.locator(DIALOG).evaluate((element) => (element as HTMLDialogElement).open)).toBe(true)
  expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden')

  const inline = await page.locator(FRAME).evaluate((element) => [
    element.style.left,
    element.style.top,
    element.style.width,
    element.style.height,
  ])
  expect(inline).toEqual(['0%', '0%', '100%', '100%'])
  await expect(page.locator('.crop-dialog__handle')).toHaveCount(8)
  await expect(page.getByRole('button', { name: RESET_IN_DIALOG })).toBeDisabled()
})

test('dragging the SE handle resizes the draft without touching the preview', async ({ page }) => {
  await waitForPaintedPreview(page)
  const before = await previewSignature(page)

  await openDialog(page)
  await resizeWithSeHandle(page, 0.7, 0.7)
  await expectFrameNear(page, 70, 70)

  const frame = await readCropFrame(page)
  expect(frame.left).toBe(0)
  expect(frame.top).toBe(0)
  await expect(page.getByRole('button', { name: RESET_IN_DIALOG })).toBeEnabled()
  expect(await previewSignature(page)).toEqual(before)
})

test('dragging inside the frame moves it without resizing it', async ({ page }) => {
  await openDialog(page)
  await resizeWithSeHandle(page, 0.7, 0.7)
  await expectFrameNear(page, 70, 70)

  const before = await readCropFrame(page)
  const canvas = await requireBox(page.locator(CANVAS))
  const startX = canvas.x + canvas.width * ((before.left + before.width / 2) / 100)
  const startY = canvas.y + canvas.height * ((before.top + before.height / 2) / 100)

  await page.mouse.move(startX, startY)
  await page.mouse.down()
  await page.mouse.move(startX + canvas.width * 0.1, startY + canvas.height * 0.1, { steps: 3 })
  await page.mouse.up()

  await expect
    .poll(async () => {
      const frame = await readCropFrame(page)
      return (
        Math.abs(frame.left - (before.left + 10)) <= 3 &&
        Math.abs(frame.top - (before.top + 10)) <= 3
      )
    })
    .toBe(true)

  const after = await readCropFrame(page)
  expect(after.width).toBe(before.width)
  expect(after.height).toBe(before.height)
})

test('a small image is upscaled so the frame stays grabbable', async ({ page }) => {
  await openDialog(page)

  // The 120×80 fixture must grow to the stage instead of drawing at its natural size, and the
  // upscale must stay aspect-exact so the frame percentages still map onto the bitmap.
  const canvas = await requireBox(page.locator(CANVAS))
  expect(canvas.width).toBeGreaterThanOrEqual(240)
  expect(Math.abs(canvas.width / canvas.height - SAMPLE_ASPECT)).toBeLessThanOrEqual(
    SAMPLE_ASPECT * 0.01,
  )

  await resizeWithSeHandle(page, 0.7, 0.7)
  await expectFrameNear(page, 70, 70)

  const before = await readCropFrame(page)
  const centreX = canvas.x + canvas.width * ((before.left + before.width / 2) / 100)
  const centreY = canvas.y + canvas.height * ((before.top + before.height / 2) / 100)

  const hit = await page.evaluate(
    ({ x, y }) => {
      const element = document.elementFromPoint(x, y)
      return {
        isFrame: element?.classList.contains('crop-dialog__frame') ?? false,
        handle: element?.closest('[data-handle]')?.getAttribute('data-handle') ?? null,
      }
    },
    { x: centreX, y: centreY },
  )
  expect(hit.handle).toBeNull()
  expect(hit.isFrame).toBe(true)

  await page.mouse.move(centreX, centreY)
  await page.mouse.down()
  await page.mouse.move(centreX + canvas.width * 0.15, centreY + canvas.height * 0.15, {
    steps: 3,
  })
  await page.mouse.up()

  await expect
    .poll(async () => {
      const frame = await readCropFrame(page)
      return (
        Math.abs(frame.left - (before.left + 15)) <= 3 &&
        Math.abs(frame.top - (before.top + 15)) <= 3
      )
    })
    .toBe(true)

  const after = await readCropFrame(page)
  expect(after.width).toBe(before.width)
  expect(after.height).toBe(before.height)
})

test('Apply commits the frame and the readout matches the sampled region', async ({ page }) => {
  await waitForPaintedPreview(page)
  const before = await previewSignature(page)
  expect(await readCropReadout(page)).toBe(FULL_READOUT)

  await openDialog(page)
  await resizeWithSeHandle(page, 0.7, 0.6)
  await expectFrameNear(page, 70, 60)
  const frame = await readCropFrame(page)

  await applyFrame(page)
  const region = await readCropRegion(page)
  expect(region.sourceWidth).toBe(120)
  expect(region.sourceHeight).toBe(80)
  expect(region.width).toBeLessThan(120)
  expect(region.height).toBeLessThan(80)
  expect(Math.abs(region.width - (frame.width / 100) * 120)).toBeLessThanOrEqual(1)
  expect(Math.abs(region.height - (frame.height / 100) * 80)).toBeLessThanOrEqual(1)

  await expect.poll(async () => (await previewSignature(page)).checksum).not.toBe(before.checksum)
  const after = await previewSignature(page)
  expect(after.width).toBe(before.width)
})

test('Cancel discards the draft frame', async ({ page }) => {
  await openDialog(page)
  await resizeWithSeHandle(page, 0.7, 0.7)
  await expectFrameNear(page, 70, 70)
  await applyFrame(page)
  const applied = await readCropReadout(page)

  await openDialog(page)
  await resizeWithSeHandle(page, 0.5, 0.5)
  await expectFrameNear(page, 50, 50)
  await page.getByRole('button', { name: 'Cancel' }).click()

  await expect(page.locator(DIALOG)).toBeHidden()
  expect(await readCropReadout(page)).toBe(applied)
})

test('Escape discards the draft frame', async ({ page }) => {
  await openDialog(page)
  await resizeWithSeHandle(page, 0.7, 0.7)
  await expectFrameNear(page, 70, 70)
  await applyFrame(page)
  const applied = await readCropReadout(page)

  await openDialog(page)
  await resizeWithSeHandle(page, 0.5, 0.5)
  await expectFrameNear(page, 50, 50)
  await page.keyboard.press('Escape')

  await expect(page.locator(DIALOG)).toBeHidden()
  expect(await readCropReadout(page)).toBe(applied)
})

test('the W percent field crops the width and Reset crop restores the full frame', async ({ page }) => {
  const reset = page.getByRole('button', { name: RESET_PANEL })
  await expect(reset).toBeDisabled()

  const widthField = page.getByLabel('W', { exact: true })
  await widthField.fill('50')
  await widthField.blur()

  await expect
    .poll(async () => Math.abs((await readCropRegion(page)).width - 60))
    .toBeLessThanOrEqual(1)
  const region = await readCropRegion(page)
  expect(Math.abs(region.width - 60)).toBeLessThanOrEqual(1)
  expect(region.height).toBe(80)

  await expect(reset).toBeEnabled()
  await reset.click()
  await expect(page.locator(READOUT)).toHaveText(FULL_READOUT)
  await expect(reset).toBeDisabled()
})

test('the full-frame crop keeps its inset border', async ({ page }) => {
  await openDialog(page)
  expect(await readCropFrame(page)).toEqual({ left: 0, top: 0, width: 100, height: 100 })

  const shadow = await page.locator(FRAME).evaluate((element) => getComputedStyle(element).boxShadow)
  expect(shadow).toContain('inset')
})
