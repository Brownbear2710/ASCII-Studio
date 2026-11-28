import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import type { Locator, Page, TestInfo } from '@playwright/test'
import { uploadSample } from './helpers'

const SIZE_PATTERN = /(\d+)\s*×\s*(\d+)\s*px/
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const IHDR_WIDTH_OFFSET = 16
const IHDR_HEIGHT_OFFSET = 20

interface ExportResult {
  readonly bytes: Buffer
  readonly width: number
  readonly height: number
}

function exportButton(page: Page, name: string): Locator {
  return page.getByRole('button', { name })
}

async function readSizeLabel(button: Locator): Promise<{ readonly width: number; readonly height: number }> {
  const label = (await button.locator('.editor-export__size').innerText()).replace(/\s+/g, ' ')
  const match = SIZE_PATTERN.exec(label)
  if (match === null) {
    throw new Error(`The export size label "${label}" does not contain "<width> × <height> px".`)
  }
  return { width: Number(match[1]), height: Number(match[2]) }
}

async function exportAndInspect(
  page: Page,
  testInfo: TestInfo,
  buttonName: string,
  fileName: string,
): Promise<ExportResult> {
  const button = exportButton(page, buttonName)
  await expect(button).toBeEnabled()
  const label = await readSizeLabel(button)

  const [download] = await Promise.all([page.waitForEvent('download'), button.click()])

  expect(download.suggestedFilename()).toBe('ascii-sample.png')
  expect(await download.failure()).toBeNull()

  const target = testInfo.outputPath(fileName)
  await download.saveAs(target)
  const bytes = await readFile(target)

  // Signature `\x89PNG`, verified before the chunk offsets below are meaningful.
  expect(bytes.subarray(0, PNG_SIGNATURE.length)).toEqual(PNG_SIGNATURE)
  expect(bytes.subarray(12, 16).toString('ascii')).toBe('IHDR')

  const width = bytes.readUInt32BE(IHDR_WIDTH_OFFSET)
  const height = bytes.readUInt32BE(IHDR_HEIGHT_OFFSET)

  expect({ width, height }).toEqual({ width: label.width, height: label.height })

  // The export finishes by clearing its busy state; checking it afterwards keeps the
  // error-alert assertion below meaningful instead of racing the async encode.
  await expect(button).toBeEnabled()
  await expect(page.getByRole('alert')).toHaveCount(0)

  return { bytes, width, height }
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await uploadSample(page)
})

test('Export PNG downloads a PNG matching its size label', async ({ page }, testInfo) => {
  const result = await exportAndInspect(page, testInfo, 'Export PNG', 'export-1x.png')

  expect(result.bytes.length).toBeGreaterThan(PNG_SIGNATURE.length)
  expect(result.width).toBeGreaterThan(0)
  expect(result.height).toBeGreaterThan(0)
})

test('Export 2× downloads a PNG with exactly double the 1× dimensions', async ({ page }, testInfo) => {
  const single = await exportAndInspect(page, testInfo, 'Export PNG', 'export-1x.png')
  const double = await exportAndInspect(page, testInfo, 'Export 2×', 'export-2x.png')

  expect(double.width).toBe(single.width * 2)
  expect(double.height).toBe(single.height * 2)
})
