import { expect, test } from '@playwright/test'
import { SAMPLE_NAME, previewSignature, selectFile, uploadSample } from './helpers'

const DROPZONE = '.upload-dropzone'
const UPLOAD_ERROR = '.upload-error[role="alert"]'
const FILENAME = '.editor-header__filename'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.locator(DROPZONE)).toBeVisible()
})

test('uploading a PNG opens the editor and paints glyphs', async ({ page }) => {
  await uploadSample(page)

  await expect(page.locator(FILENAME)).toHaveText(SAMPLE_NAME)

  const signature = await previewSignature(page)
  expect(signature.width).toBeGreaterThan(100)
  expect(signature.checksum).toBeGreaterThan(0)
  expect(signature.glyphRatio).toBeGreaterThan(0.01)
  await expect(page.locator(DROPZONE)).toHaveCount(0)
})

test('an unsupported file type is rejected with a readable alert', async ({ page }) => {
  await selectFile(page, { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not an image') })

  await expect(page.locator(UPLOAD_ERROR)).toContainText('Unsupported file type')
  // The handler clears the input on change; while the upload page is still mounted the value
  // must be empty so a picker can hand back the same file and still fire a change.
  await expect
    .poll(() =>
      page.locator('input[type=file]').evaluate((element) => (element as HTMLInputElement).value),
    )
    .toBe('')
  await expect(page.locator(DROPZONE)).toBeVisible()
  await expect(page.locator('.editor-preview__canvas')).toHaveCount(0)
})

test('an oversized image is rejected before decoding', async ({ page }) => {
  await selectFile(page, {
    name: 'big.png',
    mimeType: 'image/png',
    buffer: Buffer.alloc(21 * 1024 * 1024),
  })

  const error = page.locator(UPLOAD_ERROR)
  await expect(error).toContainText(/too large/i)
  await expect(error).toContainText('20 MB')
  await expect(page.locator(DROPZONE)).toBeVisible()
})

test('“Change image” goes back to the dropzone', async ({ page }) => {
  await uploadSample(page)
  await page.getByRole('button', { name: 'Change image' }).click()

  await expect(page.locator(DROPZONE)).toBeVisible()
  await expect(page.locator('.editor-preview__canvas')).toHaveCount(0)
})

test('the same file can be selected again after changing the image', async ({ page }) => {
  await uploadSample(page)
  await page.getByRole('button', { name: 'Change image' }).click()
  await expect(page.locator(DROPZONE)).toBeVisible()

  await uploadSample(page, SAMPLE_NAME, 'image/png')

  await expect(page.locator(FILENAME)).toHaveText(SAMPLE_NAME)
  await expect.poll(async () => (await previewSignature(page)).glyphRatio).toBeGreaterThan(0.01)
})
