import { describe, expect, it } from 'vitest'
import { computeCanvasSize, computeRows } from '../geometry'

const CELL = { cellW: 8, cellH: 16 }

describe('computeRows', () => {
  it('halves the row count for a square image when cells are twice as tall as they are wide', () => {
    expect(computeRows(40, 100, 100, CELL)).toBe(20)
  })

  it('reduces rows for a wide image', () => {
    expect(computeRows(40, 200, 100, CELL)).toBe(10)
    expect(computeRows(40, 400, 100, CELL)).toBe(5)
  })

  it('increases rows for a tall image', () => {
    expect(computeRows(40, 100, 200, CELL)).toBe(40)
  })

  it('never returns less than one row', () => {
    expect(computeRows(1, 5000, 1, CELL)).toBe(1)
    expect(computeRows(0, 100, 100, CELL)).toBe(1)
    expect(computeRows(40, 0, 100, CELL)).toBe(1)
  })

  it('falls back to a single row for degenerate cell sizes', () => {
    expect(computeRows(40, 100, 100, { cellW: 0, cellH: 16 })).toBe(1)
    expect(computeRows(40, 100, 100, { cellW: 8, cellH: 0 })).toBe(1)
  })
})

describe('computeCanvasSize', () => {
  it('multiplies the grid by the cell size', () => {
    expect(computeCanvasSize(40, 80, CELL)).toEqual({ width: 320, height: 1280 })
  })

  it('rounds fractional cell sizes', () => {
    expect(computeCanvasSize(3, 3, { cellW: 8.4, cellH: 16.6 })).toEqual({ width: 25, height: 50 })
  })

  it('never returns a zero-sized canvas', () => {
    expect(computeCanvasSize(0, 0, CELL)).toEqual({ width: 1, height: 1 })
  })
})
