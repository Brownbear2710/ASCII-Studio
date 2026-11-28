import type { AsciiParams } from './types'

type ToneParams = Pick<AsciiParams, 'brightness' | 'contrast' | 'gamma'>
type ColorParams = Pick<AsciiParams, 'saturation' | 'brightness'>

const MAX_CHANNEL = 255
const MID_CHANNEL = 128

function clampRange(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, value))
}

// 8-bit storage means every channel is an integer, so clamping and rounding belong together.
export function clampChannel(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.round(Math.min(MAX_CHANNEL, Math.max(0, value)))
}

// Rec. 709 weights: human vision is far more sensitive to green than to blue.
export function luminance(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function adjustLuminance(l: number, p: ToneParams): number {
  if (!Number.isFinite(l)) return 0

  const brightened = clampRange(l + (p.brightness / 100) * MAX_CHANNEL, 0, MAX_CHANNEL)
  const contrasted = clampRange(
    (brightened - MID_CHANNEL) * (1 + p.contrast / 100) + MID_CHANNEL,
    0,
    MAX_CHANNEL,
  )
  // Gamma 1 is a true identity, so skip the power call to keep identity output bit-exact.
  if (p.gamma === 1 || contrasted === 0) return contrasted

  return clampRange(MAX_CHANNEL * (contrasted / MAX_CHANNEL) ** (1 / p.gamma), 0, MAX_CHANNEL)
}

export function adjustColor(
  r: number,
  g: number,
  b: number,
  p: ColorParams,
): readonly [number, number, number] {
  const gray = luminance(r, g, b)
  const shift = (p.brightness / 100) * MAX_CHANNEL
  const mix = (channel: number): number =>
    clampChannel(gray + (channel - gray) * p.saturation + shift)
  return [mix(r), mix(g), mix(b)]
}

function parseHexPair(hex: string): number {
  return Number.parseInt(hex, 16)
}

export function hexToRgb(hex: string): readonly [number, number, number] {
  const value = hex.trim().replace(/^#/, '')

  if (/^[0-9a-f]{3}$/i.test(value)) {
    const [r, g, b] = value
    return [parseHexPair(r + r), parseHexPair(g + g), parseHexPair(b + b)]
  }

  if (/^[0-9a-f]{6}$/i.test(value)) {
    return [
      parseHexPair(value.slice(0, 2)),
      parseHexPair(value.slice(2, 4)),
      parseHexPair(value.slice(4, 6)),
    ]
  }

  throw new Error(`Invalid hex color: "${hex}". Expected #rrggbb or #rgb.`)
}

export function rgbToCss(r: number, g: number, b: number): string {
  return `rgb(${clampChannel(r)}, ${clampChannel(g)}, ${clampChannel(b)})`
}
