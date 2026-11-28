import { rgbToCss } from './color'
import { computeCanvasSize } from './geometry'
import type { AsciiGrid, AsciiParams } from './types'

function resolveScale(scale: number): number {
  return Number.isFinite(scale) && scale > 0 ? scale : 1
}

export function renderAsciiToCanvas(
  grid: AsciiGrid,
  params: AsciiParams,
  canvas: HTMLCanvasElement,
  scale = 1,
): { readonly width: number; readonly height: number } {
  const factor = resolveScale(scale)
  const base = computeCanvasSize(grid.columns, grid.rows, grid.cell)
  const width = Math.max(1, Math.round(base.width * factor))
  const height = Math.max(1, Math.round(base.height * factor))

  // Assigning width/height resets all context state, so it has to happen before the context setup.
  canvas.width = width
  canvas.height = height

  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Unable to render the ASCII grid: the 2D canvas context is unavailable.')

  ctx.fillStyle = params.background
  ctx.fillRect(0, 0, width, height)

  ctx.font = `${params.fontSize * factor}px ${params.fontFamily}`
  ctx.textBaseline = 'top'
  ctx.textAlign = 'left'

  const cellW = grid.cell.cellW * factor
  const cellH = grid.cell.cellH * factor

  for (let row = 0; row < grid.rows; row += 1) {
    for (let col = 0; col < grid.columns; col += 1) {
      const cell = grid.cells[row * grid.columns + col]
      if (!cell) continue

      ctx.fillStyle = rgbToCss(cell.r, cell.g, cell.b)
      ctx.fillText(cell.char, col * cellW, row * cellH)
    }
  }

  return { width, height }
}
