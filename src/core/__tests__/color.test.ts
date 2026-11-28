import { describe, expect, it } from 'vitest'
import {
  adjustColor,
  adjustLuminance,
  clampChannel,
  hexToRgb,
  luminance,
  rgbToCss,
} from '../color'

const IDENTITY_TONE = { brightness: 0, contrast: 0, gamma: 1 }
const IDENTITY_COLOR = { saturation: 1, brightness: 0 }

describe('luminance', () => {
  it('maps white to 255 and black to 0', () => {
    expect(luminance(255, 255, 255)).toBeCloseTo(255, 5)
    expect(luminance(0, 0, 0)).toBeCloseTo(0, 5)
  })

  it('uses Rec. 709 weights, so green outweighs red which outweighs blue', () => {
    const red = luminance(255, 0, 0)
    const green = luminance(0, 255, 0)
    const blue = luminance(0, 0, 255)

    expect(green).toBeGreaterThan(red)
    expect(red).toBeGreaterThan(blue)
    expect(green).toBeCloseTo(182.376, 3)
    expect(blue).toBeCloseTo(18.411, 3)
  })
})

describe('clampChannel', () => {
  it('keeps in-range channels and rounds them to bytes', () => {
    expect(clampChannel(0)).toBe(0)
    expect(clampChannel(255)).toBe(255)
    expect(clampChannel(12.4)).toBe(12)
    expect(clampChannel(12.6)).toBe(13)
  })

  it('clamps every out-of-range value', () => {
    expect(clampChannel(-0.5)).toBe(0)
    expect(clampChannel(-120)).toBe(0)
    expect(clampChannel(255.4)).toBe(255)
    expect(clampChannel(9999)).toBe(255)
    expect(clampChannel(Number.NaN)).toBe(0)
  })
})

describe('adjustLuminance', () => {
  it('is the identity with brightness 0, contrast 0 and gamma 1', () => {
    for (const value of [0, 1, 37.5, 128, 200, 254, 255]) {
      expect(adjustLuminance(value, IDENTITY_TONE)).toBeCloseTo(value, 6)
    }
  })

  it('saturates to 255 and 0 at maximum brightness and darkness', () => {
    expect(adjustLuminance(200, { ...IDENTITY_TONE, brightness: 100 })).toBe(255)
    expect(adjustLuminance(10, { ...IDENTITY_TONE, brightness: -100 })).toBe(0)
  })

  it('pushes both ends apart with positive contrast and flattens toward mid grey with negative contrast', () => {
    const bright = adjustLuminance(200, { ...IDENTITY_TONE, contrast: 100 })
    const dark = adjustLuminance(50, { ...IDENTITY_TONE, contrast: 100 })
    const flat = adjustLuminance(200, { ...IDENTITY_TONE, contrast: -100 })

    expect(bright).toBe(255)
    expect(dark).toBe(0)
    expect(flat).toBeCloseTo(128, 6)
  })

  it('brightens mid grey when gamma is above 1 and darkens it below 1', () => {
    const brightened = adjustLuminance(128, { ...IDENTITY_TONE, gamma: 2 })
    const darkened = adjustLuminance(128, { ...IDENTITY_TONE, gamma: 0.5 })

    expect(brightened).toBeGreaterThan(128)
    expect(darkened).toBeLessThan(128)
  })

  it('keeps black black whatever the gamma is', () => {
    expect(adjustLuminance(0, { ...IDENTITY_TONE, gamma: 2.2 })).toBe(0)
    expect(adjustLuminance(0, { ...IDENTITY_TONE, gamma: 0.2 })).toBe(0)
  })

  it('clamps the result to the 0..255 range', () => {
    expect(adjustLuminance(255, { ...IDENTITY_TONE, brightness: 40 })).toBe(255)
    expect(adjustLuminance(300, IDENTITY_TONE)).toBe(255)
    expect(adjustLuminance(-40, IDENTITY_TONE)).toBe(0)
  })
})

describe('adjustColor', () => {
  it('leaves channels untouched at saturation 1 and brightness 0', () => {
    expect(adjustColor(200, 50, 10, IDENTITY_COLOR)).toEqual([200, 50, 10])
  })

  it('collapses to three equal channels at saturation 0', () => {
    const [r, g, b] = adjustColor(200, 50, 10, { saturation: 0, brightness: 0 })

    expect(r).toBe(g)
    expect(g).toBe(b)
    expect(r).toBe(adjustColor(200, 50, 10, { saturation: 0, brightness: 0 })[0])
  })

  it('adds brightness per channel and clamps the sum', () => {
    expect(adjustColor(10, 10, 10, { saturation: 1, brightness: 100 })).toEqual([255, 255, 255])
    expect(adjustColor(10, 10, 10, { saturation: 1, brightness: -100 })).toEqual([0, 0, 0])
  })

  it('never returns a channel outside 0..255', () => {
    const [r, g, b] = adjustColor(400, -90, 128, { saturation: 3, brightness: 60 })

    for (const channel of [r, g, b]) {
      expect(Number.isInteger(channel)).toBe(true)
      expect(channel).toBeGreaterThanOrEqual(0)
      expect(channel).toBeLessThanOrEqual(255)
    }
  })
})

describe('hexToRgb', () => {
  it('expands the three-digit shorthand', () => {
    expect(hexToRgb('#fff')).toEqual([255, 255, 255])
    expect(hexToRgb('#0a0')).toEqual([0, 170, 0])
  })

  it('parses the six-digit form in either case', () => {
    expect(hexToRgb('#FFFFFF')).toEqual([255, 255, 255])
    expect(hexToRgb('#0a0b0c')).toEqual([10, 11, 12])
  })

  it('throws a readable error on anything else', () => {
    expect(() => hexToRgb('nope')).toThrow(/Invalid hex color/)
    expect(() => hexToRgb('#12345')).toThrow(/Invalid hex color/)
  })
})

describe('rgbToCss', () => {
  it('formats channels as a CSS rgb() string', () => {
    expect(rgbToCss(1, 2, 3)).toBe('rgb(1, 2, 3)')
  })

  it('rounds and clamps before formatting', () => {
    expect(rgbToCss(300, -5, 12.6)).toBe('rgb(255, 0, 13)')
  })
})
