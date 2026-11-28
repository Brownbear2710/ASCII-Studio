import { describe, expect, it } from 'vitest'
import { FULL_CROP } from '../crop'
import { DEFAULT_PARAMS, PARAM_LIMITS, normalizeParams } from '../params'
import type { AsciiParams, CharsetId, ColorMode } from '../types'

describe('normalizeParams', () => {
  it('returns the defaults when nothing is supplied', () => {
    expect(normalizeParams({})).toEqual(DEFAULT_PARAMS)
  })

  it('keeps valid values as given', () => {
    const patch: Partial<AsciiParams> = {
      columns: 77,
      fontSize: 18,
      fontFamily: 'Fira Code, monospace',
      brightness: 12,
      contrast: -30,
      gamma: 1.4,
      saturation: 0.5,
      invert: true,
      charsetId: 'blocks',
      colorMode: 'mono',
      foreground: '#ffcc00',
      background: '#101010',
      crop: { x: 0.1, y: 0.2, width: 0.3, height: 0.4 },
    }

    expect(normalizeParams(patch)).toEqual(patch)
  })

  it('clamps every numeric field to its limits', () => {
    expect(normalizeParams({ columns: 10_000 }).columns).toBe(PARAM_LIMITS.columns[1])
    expect(normalizeParams({ columns: 0 }).columns).toBe(PARAM_LIMITS.columns[0])
    expect(normalizeParams({ fontSize: 1 }).fontSize).toBe(PARAM_LIMITS.fontSize[0])
    expect(normalizeParams({ fontSize: 900 }).fontSize).toBe(PARAM_LIMITS.fontSize[1])
    expect(normalizeParams({ brightness: 1000 }).brightness).toBe(PARAM_LIMITS.brightness[1])
    expect(normalizeParams({ brightness: -1000 }).brightness).toBe(PARAM_LIMITS.brightness[0])
    expect(normalizeParams({ contrast: -1000 }).contrast).toBe(PARAM_LIMITS.contrast[0])
    expect(normalizeParams({ contrast: 1000 }).contrast).toBe(PARAM_LIMITS.contrast[1])
    expect(normalizeParams({ gamma: 99 }).gamma).toBe(PARAM_LIMITS.gamma[1])
    expect(normalizeParams({ gamma: 0 }).gamma).toBe(PARAM_LIMITS.gamma[0])
    expect(normalizeParams({ saturation: -3 }).saturation).toBe(PARAM_LIMITS.saturation[0])
    expect(normalizeParams({ saturation: 9 }).saturation).toBe(PARAM_LIMITS.saturation[1])
  })

  it('rounds the column count to a whole number', () => {
    expect(normalizeParams({ columns: 42.6 }).columns).toBe(43)
    expect(normalizeParams({ columns: 42.4 }).columns).toBe(42)
  })

  it('falls back to defaults for non-finite or non-numeric values', () => {
    expect(normalizeParams({ gamma: Number.NaN }).gamma).toBe(DEFAULT_PARAMS.gamma)
    expect(normalizeParams({ columns: Number.POSITIVE_INFINITY }).columns).toBe(DEFAULT_PARAMS.columns)
    expect(normalizeParams({ fontSize: 'big' as unknown as number }).fontSize).toBe(DEFAULT_PARAMS.fontSize)
  })

  it('falls back to the default charset for an unknown id', () => {
    expect(normalizeParams({ charsetId: 'fancy' as CharsetId }).charsetId).toBe(DEFAULT_PARAMS.charsetId)
  })

  it('falls back to the default color mode for an unknown value', () => {
    expect(normalizeParams({ colorMode: 'rainbow' as ColorMode }).colorMode).toBe(DEFAULT_PARAMS.colorMode)
  })

  it('accepts source and mono color modes', () => {
    expect(normalizeParams({ colorMode: 'mono' }).colorMode).toBe('mono')
    expect(normalizeParams({ colorMode: 'source' }).colorMode).toBe('source')
  })

  it('falls back to the default colors when a hex color is malformed', () => {
    expect(normalizeParams({ foreground: 'red' }).foreground).toBe(DEFAULT_PARAMS.foreground)
    expect(normalizeParams({ background: '#12345' }).background).toBe(DEFAULT_PARAMS.background)
    expect(normalizeParams({ background: '' }).background).toBe(DEFAULT_PARAMS.background)
    expect(normalizeParams({ foreground: '#abc' }).foreground).toBe('#abc')
    expect(normalizeParams({ foreground: '#FF0000' }).foreground).toBe('#FF0000')
  })

  it('falls back for an empty or blank font family', () => {
    expect(normalizeParams({ fontFamily: '' }).fontFamily).toBe(DEFAULT_PARAMS.fontFamily)
    expect(normalizeParams({ fontFamily: '   ' }).fontFamily).toBe(DEFAULT_PARAMS.fontFamily)
  })

  it('only accepts booleans for invert', () => {
    expect(normalizeParams({ invert: true }).invert).toBe(true)
    expect(normalizeParams({ invert: 'yes' as unknown as boolean }).invert).toBe(DEFAULT_PARAMS.invert)
  })
})

describe('normalizeParams crop', () => {
  it('defaults to the full frame, without sharing the module constant', () => {
    expect(DEFAULT_PARAMS.crop).toEqual(FULL_CROP)
    expect(DEFAULT_PARAMS.crop).not.toBe(FULL_CROP)
    expect(normalizeParams({}).crop).toEqual(FULL_CROP)
  })

  it('keeps a valid crop intact', () => {
    expect(normalizeParams({ crop: { x: 0.1, y: 0.2, width: 0.3, height: 0.4 } }).crop).toEqual({
      x: 0.1,
      y: 0.2,
      width: 0.3,
      height: 0.4,
    })
  })

  it('clamps an overflowing crop back inside the frame', () => {
    expect(normalizeParams({ crop: { x: 2, y: 2, width: 5, height: 5 } }).crop).toEqual({
      x: 0,
      y: 0,
      width: 1,
      height: 1,
    })
  })
})
