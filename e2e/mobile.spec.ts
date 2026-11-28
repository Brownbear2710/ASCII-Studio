import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import {
  previewSignature,
  readCropFrame,
  readCropRegion,
  uploadSample,
  waitForPaintedPreview,
} from './helpers'

const CROP_BUTTON = 'Crop image…'
const DIALOG = 'dialog.crop-dialog'
const CANVAS = '.crop-dialog__canvas'
const SE_HANDLE = '.crop-dialog__handle--se'
const TOUCH_STEPS = 4
const HANDLE_TARGET_RATIO = 0.7

function collectPageErrors(page: Page): string[] {
  const messages: string[] = []
  page.on('pageerror', (error) => messages.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') messages.push(`console: ${message.text()}`)
  })
  return messages
}

/**
 * Chrome's gesture recogniser drops a click when a burst of CDP touch events is followed
 * immediately by another tap, so each contact change is allowed to paint before the next one.
 */
async function nextPaint(page: Page): Promise<void> {
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  )
}

test('crop handles are finger sized and touch drag commits through Apply', async ({ page, context }) => {
  const errors = collectPageErrors(page)
  await page.goto('/')
  await uploadSample(page)
  await waitForPaintedPreview(page)
  const before = await previewSignature(page)

  await page.getByRole('button', { name: CROP_BUTTON }).tap()
  const dialog = page.locator(DIALOG)
  await expect(dialog).toBeVisible()
  expect(await dialog.evaluate((element) => (element as HTMLDialogElement).open)).toBe(true)

  const handleSizes = await page.locator('.crop-dialog__handle').evaluateAll((elements) =>
    elements.map((element) => {
      const box = element.getBoundingClientRect()
      return { width: box.width, height: box.height }
    }),
  )
  expect(handleSizes).toHaveLength(8)
  for (const size of handleSizes) {
    expect(size.width).toBeGreaterThanOrEqual(44)
    expect(size.height).toBeGreaterThanOrEqual(44)
  }

  const canvas = await page.locator(CANVAS).boundingBox()
  const handle = await page.locator(SE_HANDLE).boundingBox()
  if (canvas === null || handle === null) {
    throw new Error('The crop surface or its SE handle is not laid out.')
  }

  // Touch input goes through CDP because Playwright's mouse cannot emulate finger contacts.
  const cdp = await context.newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: Math.round(handle.x + handle.width / 2), y: Math.round(handle.y + handle.height / 2) }],
  })
  await nextPaint(page)
  for (let step = 1; step <= TOUCH_STEPS; step += 1) {
    const ratio = 1 - (1 - HANDLE_TARGET_RATIO) * (step / TOUCH_STEPS)
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [
        {
          x: Math.round(canvas.x + canvas.width * ratio),
          y: Math.round(canvas.y + canvas.height * ratio),
        },
      ],
    })
    await nextPaint(page)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await nextPaint(page)
  await cdp.detach()

  await expect
    .poll(async () => {
      const frame = await readCropFrame(page)
      return frame.width < 95 && frame.height < 95
    })
    .toBe(true)
  const frame = await readCropFrame(page)
  expect(frame.width).toBeLessThan(95)
  expect(frame.height).toBeLessThan(95)
  expect(await previewSignature(page)).toEqual(before)

  await page.getByRole('button', { name: 'Apply' }).tap()
  await expect(dialog).toBeHidden()

  const region = await readCropRegion(page)
  expect(region.width).toBeLessThan(120)
  expect(Math.abs(region.width - (frame.width / 100) * 120)).toBeLessThanOrEqual(2)
  expect(errors).toEqual([])
})
