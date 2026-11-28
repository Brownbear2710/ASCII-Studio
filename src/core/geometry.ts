import type { CellSize } from './types'

export function computeRows(
  columns: number,
  imageWidth: number,
  imageHeight: number,
  cell: CellSize,
): number {
  const isMeasurable =
    Number.isFinite(columns) &&
    columns > 0 &&
    Number.isFinite(imageWidth) &&
    imageWidth > 0 &&
    Number.isFinite(imageHeight) &&
    imageHeight > 0 &&
    cell.cellW > 0 &&
    cell.cellH > 0

  if (!isMeasurable) return 1

  // Glyph cells are taller than they are wide, so the vertical count must shrink by cellW / cellH
  // or the output looks vertically squashed.
  const rows = Math.round(columns * (imageHeight / imageWidth) * (cell.cellW / cell.cellH))
  return Math.max(1, rows)
}

export function computeCanvasSize(
  columns: number,
  rows: number,
  cell: CellSize,
): { readonly width: number; readonly height: number } {
  const width = Math.max(1, Math.round(columns * cell.cellW))
  const height = Math.max(1, Math.round(rows * cell.cellH))
  return { width, height }
}
