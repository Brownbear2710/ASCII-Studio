import { getCharset, pickChar } from './charset'
import { adjustColor, adjustLuminance, hexToRgb, luminance } from './color'
import { resolveCropPixels } from './crop'
import { computeRows } from './geometry'
import { sampleImage } from './sample'
import type { AsciiCell, AsciiGrid, AsciiParams, CellSize, SourceImage } from './types'

export function buildGrid(source: SourceImage, params: AsciiParams, cell: CellSize): AsciiGrid {
  const columns = Math.max(1, Math.round(params.columns))
  const region = resolveCropPixels(params.crop, source.width, source.height)
  const rows = computeRows(columns, region.width, region.height, cell)
  const pixels = sampleImage(source, columns, rows, region)
  const charset = getCharset(params.charsetId)
  const mono = params.colorMode === 'mono' ? hexToRgb(params.foreground) : null

  const cells: AsciiCell[] = new Array(columns * rows)
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < columns; col += 1) {
      const cellIndex = row * columns + col
      const pixelIndex = cellIndex * 4
      const r = pixels[pixelIndex]
      const g = pixels[pixelIndex + 1]
      const b = pixels[pixelIndex + 2]

      const tone = adjustLuminance(luminance(r, g, b), params)
      const [cr, cg, cb] = mono ?? adjustColor(r, g, b, params)

      cells[cellIndex] = {
        char: pickChar(charset.chars, tone, params.invert),
        r: cr,
        g: cg,
        b: cb,
      }
    }
  }

  return { columns, rows, cells, cell }
}
