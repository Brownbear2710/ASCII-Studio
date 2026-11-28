import { useEffect, useRef } from 'react'
import type { ReactElement } from 'react'
import { buildGrid, renderAsciiToCanvas } from '../../core'
import type { AsciiParams, CellSize, LoadedImage } from '../../core'

interface AsciiPreviewProps {
  readonly image: LoadedImage
  readonly params: AsciiParams
  readonly cell: CellSize
}

export function AsciiPreview({ image, params, cell }: AsciiPreviewProps): ReactElement {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (canvas === null) return

    // A slider drag can deliver several updates per frame; one scheduled frame per burst keeps
    // the pixel pipeline off the input path.
    const frame = requestAnimationFrame(() => {
      const grid = buildGrid(
        { width: image.width, height: image.height, source: image.bitmap },
        params,
        cell,
      )
      renderAsciiToCanvas(grid, params, canvas)
    })

    return () => cancelAnimationFrame(frame)
  }, [image, params, cell])

  return (
    <div className="editor-preview">
      <div className="editor-preview__frame">
        <canvas
          ref={canvasRef}
          className="editor-preview__canvas"
          role="img"
          aria-label={`ASCII preview of ${image.name}`}
        />
      </div>
    </div>
  )
}
