import { CROP_MIN_SIZE, FULL_CROP, normalizeCrop } from '../../core'
import type { CropRect } from '../../core'

export type CropHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'

export interface UnitPoint {
  readonly x: number
  readonly y: number
}

interface Box {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}

export const CROP_HANDLES: readonly CropHandle[] = [
  'nw',
  'n',
  'ne',
  'e',
  'se',
  's',
  'sw',
  'w',
]

export function isCropHandle(value: string | null): value is CropHandle {
  return value !== null && CROP_HANDLES.some((handle) => handle === value)
}

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(1, Math.max(0, value))
}

export function mapPointer(box: Box, clientX: number, clientY: number): UnitPoint | null {
  if (box.width <= 0 || box.height <= 0) return null

  return {
    x: clampUnit((clientX - box.left) / box.width),
    y: clampUnit((clientY - box.top) / box.height),
  }
}

export function isSameCrop(a: CropRect, b: CropRect): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height
}

export function isFullCrop(crop: CropRect): boolean {
  return isSameCrop(crop, FULL_CROP)
}

export function createCrop(anchor: UnitPoint, point: UnitPoint): CropRect {
  const width = Math.max(Math.abs(point.x - anchor.x), CROP_MIN_SIZE)
  const height = Math.max(Math.abs(point.y - anchor.y), CROP_MIN_SIZE)

  // A *minimum* drag must not collapse the crop to a sliver, so it grows away from the anchor in
  // whichever direction the pointer travelled.
  const x = point.x >= anchor.x ? anchor.x : anchor.x - width
  const y = point.y >= anchor.y ? anchor.y : anchor.y - height

  return normalizeCrop({ x, y, width, height })
}

export function moveCrop(crop: CropRect, dx: number, dy: number): CropRect {
  // normalizeCrop owns the [0, 1 - size] clamp, so moving never shrinks or escapes the image.
  return normalizeCrop({ ...crop, x: crop.x + dx, y: crop.y + dy })
}

export function resizeCrop(crop: CropRect, handle: CropHandle, point: UnitPoint): CropRect {
  const left = crop.x
  const top = crop.y
  const right = crop.x + crop.width
  const bottom = crop.y + crop.height

  const affectsLeft = handle === 'nw' || handle === 'w' || handle === 'sw'
  const affectsRight = handle === 'ne' || handle === 'e' || handle === 'se'
  const affectsTop = handle === 'nw' || handle === 'n' || handle === 'ne'
  const affectsBottom = handle === 'sw' || handle === 's' || handle === 'se'

  // Only the dragged edges move; the opposite edges keep their coordinates, so an edge handle
  // resizes one axis and leaves the other alone.
  const nextLeft = affectsLeft ? Math.min(point.x, right - CROP_MIN_SIZE) : left
  const nextRight = affectsRight ? Math.max(point.x, left + CROP_MIN_SIZE) : right
  const nextTop = affectsTop ? Math.min(point.y, bottom - CROP_MIN_SIZE) : top
  const nextBottom = affectsBottom ? Math.max(point.y, top + CROP_MIN_SIZE) : bottom

  return normalizeCrop({
    x: nextLeft,
    y: nextTop,
    width: nextRight - nextLeft,
    height: nextBottom - nextTop,
  })
}
