import type { CellSize } from './types'

const FALLBACK_ADVANCE_RATIO = 0.6

export function measureCell(fontFamily: string, fontSize: number): CellSize {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')

  if (!ctx) throw new Error('Unable to measure the glyph cell: the 2D canvas context is unavailable.')

  ctx.font = `${fontSize}px ${fontFamily}`
  ctx.textBaseline = 'top'

  const advance = ctx.measureText('M').width
  // A missing font can report a zero advance, which would collapse the grid; 0.6em is the
  // conventional monospace advance and keeps the geometry usable.
  const cellW = advance > 0 ? advance : fontSize * FALLBACK_ADVANCE_RATIO

  return { cellW, cellH: fontSize }
}
