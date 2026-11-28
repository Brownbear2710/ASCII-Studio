import { CHARSETS } from './charset'
import { FULL_CROP, normalizeCrop } from './crop'
import type { AsciiParams, CharsetId, ColorMode } from './types'

export const PARAM_LIMITS: {
  readonly columns: readonly [number, number]
  readonly fontSize: readonly [number, number]
  readonly brightness: readonly [number, number]
  readonly contrast: readonly [number, number]
  readonly gamma: readonly [number, number]
  readonly saturation: readonly [number, number]
} = {
  columns: [20, 240],
  fontSize: [4, 72],
  brightness: [-100, 100],
  contrast: [-100, 100],
  gamma: [0.2, 3],
  saturation: [0, 2],
}

export const DEFAULT_PARAMS: AsciiParams = {
  columns: 100,
  fontSize: 12,
  fontFamily: 'ui-monospace, "Cascadia Mono", Consolas, "Courier New", monospace',
  brightness: 0,
  contrast: 0,
  gamma: 1,
  saturation: 1,
  invert: false,
  charsetId: 'classic',
  colorMode: 'source',
  foreground: '#e8e8e8',
  background: '#0d0d10',
  crop: { ...FULL_CROP },
}

const HEX_COLOR_PATTERN = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i

function isCharsetId(value: unknown): value is CharsetId {
  return CHARSETS.some((entry) => entry.id === value)
}

function isColorMode(value: unknown): value is ColorMode {
  return value === 'source' || value === 'mono'
}

function clampNumber(
  value: unknown,
  limits: readonly [number, number],
  fallback: number,
  shouldRound: boolean,
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback

  const clamped = Math.min(limits[1], Math.max(limits[0], value))
  return shouldRound ? Math.round(clamped) : clamped
}

function normalizeColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback

  const trimmed = value.trim()
  return HEX_COLOR_PATTERN.test(trimmed) ? trimmed : fallback
}

function normalizeFontFamily(value: unknown): string {
  if (typeof value !== 'string') return DEFAULT_PARAMS.fontFamily

  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : DEFAULT_PARAMS.fontFamily
}

export function normalizeParams(patch: Partial<AsciiParams>): AsciiParams {
  return {
    columns: clampNumber(patch.columns, PARAM_LIMITS.columns, DEFAULT_PARAMS.columns, true),
    fontSize: clampNumber(patch.fontSize, PARAM_LIMITS.fontSize, DEFAULT_PARAMS.fontSize, false),
    fontFamily: normalizeFontFamily(patch.fontFamily),
    brightness: clampNumber(patch.brightness, PARAM_LIMITS.brightness, DEFAULT_PARAMS.brightness, false),
    contrast: clampNumber(patch.contrast, PARAM_LIMITS.contrast, DEFAULT_PARAMS.contrast, false),
    gamma: clampNumber(patch.gamma, PARAM_LIMITS.gamma, DEFAULT_PARAMS.gamma, false),
    saturation: clampNumber(patch.saturation, PARAM_LIMITS.saturation, DEFAULT_PARAMS.saturation, false),
    invert: typeof patch.invert === 'boolean' ? patch.invert : DEFAULT_PARAMS.invert,
    charsetId: isCharsetId(patch.charsetId) ? patch.charsetId : DEFAULT_PARAMS.charsetId,
    colorMode: isColorMode(patch.colorMode) ? patch.colorMode : DEFAULT_PARAMS.colorMode,
    foreground: normalizeColor(patch.foreground, DEFAULT_PARAMS.foreground),
    background: normalizeColor(patch.background, DEFAULT_PARAMS.background),
    crop: normalizeCrop(patch.crop),
  }
}
