import { describe, expect, it } from 'vitest'
import { CHARSETS, getCharset, pickChar } from '../charset'
import type { CharsetId } from '../types'

const RAMP = ' .:-=+*#%@'
const last = RAMP.length - 1

describe('CHARSETS', () => {
  it('ships five charsets with unique ids and classic first', () => {
    expect(CHARSETS).toHaveLength(5)

    const ids = CHARSETS.map((entry) => entry.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toEqual(['classic', 'blocks', 'minimal', 'detailed', 'binary'])
    expect(CHARSETS[0].id).toBe('classic')
  })

  it('gives every charset a label', () => {
    for (const charset of CHARSETS) {
      expect(charset.label.trim().length).toBeGreaterThan(0)
    }
  })

  it('uses distinct printable characters in every ramp', () => {
    for (const charset of CHARSETS) {
      const chars = [...charset.chars]

      expect(chars.length).toBeGreaterThan(0)
      expect(new Set(chars).size).toBe(chars.length)

      for (const char of chars) {
        const codePoint = char.codePointAt(0) ?? 0
        expect(codePoint).toBeGreaterThanOrEqual(32)
        expect(codePoint).not.toBe(127)
      }
    }
  })

  it('only reaches further than the shortest ramp for the detailed charset', () => {
    const detailed = getCharset('detailed')

    expect(detailed.chars.length).toBeGreaterThanOrEqual(60)
    expect(detailed.chars.length).toBeLessThanOrEqual(70)
    expect(detailed.chars.endsWith('@')).toBe(true)
    expect(detailed.chars.startsWith(' ')).toBe(true)
  })
})

describe('getCharset', () => {
  it('returns the charset matching the id', () => {
    for (const charset of CHARSETS) {
      expect(getCharset(charset.id)).toBe(charset)
    }
  })

  it('falls back to classic for an unknown id', () => {
    expect(getCharset('nope' as CharsetId).id).toBe('classic')
  })
})

describe('pickChar', () => {
  it('maps the darkest luminance to the first char and the lightest to the last', () => {
    expect(pickChar(RAMP, 0, false)).toBe(' ')
    expect(pickChar(RAMP, 255, false)).toBe('@')
  })

  it('reverses the mapping when inverted', () => {
    expect(pickChar(RAMP, 0, true)).toBe('@')
    expect(pickChar(RAMP, 255, true)).toBe(' ')
  })

  it('clamps out-of-range luminance', () => {
    expect(pickChar(RAMP, -500, false)).toBe(' ')
    expect(pickChar(RAMP, 9000, false)).toBe('@')
    expect(pickChar(RAMP, -500, true)).toBe('@')
    expect(pickChar(RAMP, 9000, true)).toBe(' ')
    expect(pickChar(RAMP, Number.NaN, false)).toBe(' ')
  })

  it('walks the ramp in order', () => {
    const middle = pickChar(RAMP, 128, false)

    expect(RAMP.indexOf(middle)).toBeGreaterThan(0)
    expect(RAMP.indexOf(middle)).toBeLessThan(last)
  })

  it('never escapes the string', () => {
    expect(pickChar('ab', 999, false)).toBe('b')
    expect(pickChar('ab', 999, true)).toBe('a')
    expect(pickChar('x', 255, true)).toBe('x')
  })

  it('returns a space for an empty ramp', () => {
    expect(pickChar('', 128, false)).toBe(' ')
    expect(pickChar('', 128, true)).toBe(' ')
  })
})
