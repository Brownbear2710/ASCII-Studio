import { describe, expect, it } from 'vitest'
import { CROP_MIN_SIZE, FULL_CROP, normalizeCrop, resolveCropPixels } from '../crop'
import type { CropRect } from '../types'

function expectInBounds(crop: CropRect): void {
  expect(Number.isFinite(crop.x)).toBe(true)
  expect(Number.isFinite(crop.y)).toBe(true)
  expect(Number.isFinite(crop.width)).toBe(true)
  expect(Number.isFinite(crop.height)).toBe(true)
  expect(crop.x).toBeGreaterThanOrEqual(0)
  expect(crop.y).toBeGreaterThanOrEqual(0)
  expect(crop.width).toBeGreaterThanOrEqual(CROP_MIN_SIZE)
  expect(crop.height).toBeGreaterThanOrEqual(CROP_MIN_SIZE)
  expect(crop.x + crop.width).toBeLessThanOrEqual(1)
  expect(crop.y + crop.height).toBeLessThanOrEqual(1)
}

describe('FULL_CROP', () => {
  it('is the whole normalized frame', () => {
    expect(FULL_CROP).toEqual({ x: 0, y: 0, width: 1, height: 1 })
    expect(CROP_MIN_SIZE).toBe(0.02)
  })
})

describe('normalizeCrop', () => {
  it('falls back to the full frame for an empty input', () => {
    expect(normalizeCrop({})).toEqual(FULL_CROP)
  })

  it('always returns a fresh object', () => {
    expect(normalizeCrop({})).not.toBe(FULL_CROP)
    expect(normalizeCrop(FULL_CROP)).not.toBe(FULL_CROP)
    expect(normalizeCrop(FULL_CROP)).not.toBe(normalizeCrop(FULL_CROP))
  })

  it('clamps values outside the normalized range', () => {
    expect(normalizeCrop({ x: -0.4, y: -0.4, width: 2, height: 3 })).toEqual({
      x: 0,
      y: 0,
      width: 1,
      height: 1,
    })
    expect(normalizeCrop({ x: 0.75, y: 0.75, width: 0.5, height: 0.5 })).toEqual({
      x: 0.5,
      y: 0.5,
      width: 0.5,
      height: 0.5,
    })
  })

  it('raises sizes below the minimum', () => {
    expect(normalizeCrop({ width: 0.001, height: 0.001 })).toEqual({
      x: 0,
      y: 0,
      width: CROP_MIN_SIZE,
      height: CROP_MIN_SIZE,
    })
  })

  it('pushes the offset back so the rect never overflows the frame', () => {
    expect(normalizeCrop({ x: 0.9, width: 0.5 })).toEqual({ x: 0.5, y: 0, width: 0.5, height: 1 })
    expect(normalizeCrop({ y: 0.9, height: 0.5 })).toEqual({ x: 0, y: 0.5, width: 1, height: 0.5 })
  })

  it('produces a valid in-bounds rect for garbage input', () => {
    const inputs: readonly unknown[] = [
      null,
      undefined,
      'nope',
      42,
      [],
      { x: Number.NaN, y: Number.NaN, width: Number.NaN, height: Number.NaN },
      { x: -2, y: -2, width: -3, height: -3 },
      { x: Number.POSITIVE_INFINITY, width: Number.NEGATIVE_INFINITY },
    ]

    for (const input of inputs) {
      expectInBounds(normalizeCrop(input))
    }
  })
})

describe('resolveCropPixels', () => {
  it('maps the full crop onto the whole bitmap', () => {
    expect(resolveCropPixels(FULL_CROP, 667, 1000)).toEqual({ x: 0, y: 0, width: 667, height: 1000 })
  })

  it('rounds a centred crop to pixels without leaving the bitmap', () => {
    // 0.5 * 667 rounds to 334 for both the offset and the size, which would end at 668; the
    // size is clamped to the remaining 333 columns.
    expect(resolveCropPixels({ x: 0.5, y: 0.25, width: 0.5, height: 0.5 }, 667, 1000)).toEqual({
      x: 334,
      y: 250,
      width: 333,
      height: 500,
    })
  })

  it('rounds an interior crop to exact pixels', () => {
    expect(resolveCropPixels({ x: 0.1, y: 0.2, width: 0.25, height: 0.5 }, 667, 1000)).toEqual({
      x: 67,
      y: 200,
      width: 167,
      height: 500,
    })
  })

  it('never resolves a region to zero pixels', () => {
    const region = resolveCropPixels({ x: 0, y: 0, width: 0.0001, height: 0.0001 }, 667, 1000)

    expect(region.width).toBe(1)
    expect(region.height).toBe(1)
  })

  it('returns a safe region for a degenerate image size', () => {
    expect(resolveCropPixels(FULL_CROP, 0, 0)).toEqual({ x: 0, y: 0, width: 1, height: 1 })
    expect(resolveCropPixels(FULL_CROP, Number.NaN, Number.NaN)).toEqual({
      x: 0,
      y: 0,
      width: 1,
      height: 1,
    })
    expect(resolveCropPixels(FULL_CROP, -10, Number.POSITIVE_INFINITY)).toEqual({
      x: 0,
      y: 0,
      width: 1,
      height: 1,
    })
  })
})
