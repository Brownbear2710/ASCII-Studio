import type { CropRect, PixelRect } from './types'

export const FULL_CROP: CropRect = { x: 0, y: 0, width: 1, height: 1 }

// Below this the crop would map to a sliver too thin to sample meaningfully on a small image.
export const CROP_MIN_SIZE = 0.02

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function readComponent(
  source: Record<string, unknown>,
  key: keyof CropRect,
  fallback: number,
): number {
  const value = source[key]
  return isFiniteNumber(value) ? value : fallback
}

export function normalizeCrop(crop: unknown): CropRect {
  // Crop values arrive from reducers and percent inputs, so nothing about the shape is trustworthy.
  const source: Record<string, unknown> =
    typeof crop === 'object' && crop !== null ? (crop as Record<string, unknown>) : {}

  const width = clamp(readComponent(source, 'width', FULL_CROP.width), CROP_MIN_SIZE, 1)
  const height = clamp(readComponent(source, 'height', FULL_CROP.height), CROP_MIN_SIZE, 1)
  const x = clamp(readComponent(source, 'x', FULL_CROP.x), 0, 1 - width)
  const y = clamp(readComponent(source, 'y', FULL_CROP.y), 0, 1 - height)

  return { x, y, width, height }
}

export function resolveCropPixels(
  crop: CropRect,
  imageWidth: number,
  imageHeight: number,
): PixelRect {
  const safeWidth = isFiniteNumber(imageWidth) && imageWidth >= 1 ? imageWidth : 1
  const safeHeight = isFiniteNumber(imageHeight) && imageHeight >= 1 ? imageHeight : 1

  const cropX = isFiniteNumber(crop.x) ? crop.x : FULL_CROP.x
  const cropY = isFiniteNumber(crop.y) ? crop.y : FULL_CROP.y
  const cropWidth = isFiniteNumber(crop.width) ? crop.width : FULL_CROP.width
  const cropHeight = isFiniteNumber(crop.height) ? crop.height : FULL_CROP.height

  const maxWidth = Math.max(1, Math.floor(safeWidth))
  const maxHeight = Math.max(1, Math.floor(safeHeight))

  // Rounding both offset and size independently can push the far edge one pixel past the
  // bitmap, so the size is clamped against the already rounded offset.
  const x = clamp(Math.round(cropX * safeWidth), 0, maxWidth - 1)
  const y = clamp(Math.round(cropY * safeHeight), 0, maxHeight - 1)
  const width = clamp(Math.round(cropWidth * safeWidth), 1, maxWidth - x)
  const height = clamp(Math.round(cropHeight * safeHeight), 1, maxHeight - y)

  return { x, y, width, height }
}
