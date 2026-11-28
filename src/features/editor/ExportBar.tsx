import { useState } from 'react'
import type { ReactElement } from 'react'
import {
  buildExportFilename,
  buildGrid,
  computeCanvasSize,
  computeRows,
  downloadCanvasAsPng,
  renderAsciiToCanvas,
  resolveCropPixels,
} from '../../core'
import type { AsciiParams, CellSize, LoadedImage } from '../../core'

interface ExportBarProps {
  readonly image: LoadedImage
  readonly params: AsciiParams
  readonly cell: CellSize
}

function describeOutput(base: { readonly width: number; readonly height: number }, scale: number): string {
  const width = Math.max(1, Math.round(base.width * scale))
  const height = Math.max(1, Math.round(base.height * scale))
  return `${width} × ${height} px`
}

export function ExportBar({ image, params, cell }: ExportBarProps): ReactElement {
  const [isExporting, setIsExporting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const region = resolveCropPixels(params.crop, image.width, image.height)
  const rows = computeRows(params.columns, region.width, region.height, cell)
  const base = computeCanvasSize(params.columns, rows, cell)

  async function exportPng(scale: number): Promise<void> {
    setIsExporting(true)
    setErrorMessage(null)

    try {
      const canvas = document.createElement('canvas')
      const grid = buildGrid(
        { width: image.width, height: image.height, source: image.bitmap },
        params,
        cell,
      )
      renderAsciiToCanvas(grid, params, canvas, scale)
      await downloadCanvasAsPng(canvas, buildExportFilename(image.name))
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'The PNG could not be exported.')
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div className="editor-export">
      <div className="editor-export__actions">
        <button
          type="button"
          className="btn btn--primary editor-export__button"
          disabled={isExporting}
          onClick={() => {
            void exportPng(1)
          }}
        >
          <span>Export PNG</span>
          <span className="editor-export__size">{describeOutput(base, 1)}</span>
        </button>
        <button
          type="button"
          className="btn editor-export__button"
          disabled={isExporting}
          onClick={() => {
            void exportPng(2)
          }}
        >
          <span>Export 2×</span>
          <span className="editor-export__size">{describeOutput(base, 2)}</span>
        </button>
      </div>

      {errorMessage === null ? null : (
        <p className="editor-export__error" role="alert">
          {errorMessage}
        </p>
      )}

      <p className="editor-export__hint">Nothing leaves your browser.</p>
    </div>
  )
}
