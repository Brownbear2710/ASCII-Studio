import { useMemo } from 'react'
import type { ReactElement } from 'react'
import { computeCanvasSize, computeRows, measureCell, resolveCropPixels } from '../../core'
import { useSession } from '../../state/session'
import { AsciiPreview } from './AsciiPreview'
import { ControlPanel } from './ControlPanel'
import { CropPanel } from './CropPanel'
import { ExportBar } from './ExportBar'
import { useEditorSettings } from './useEditorSettings'
import './editor.css'

export function EditorPage(): ReactElement {
  const { image, setImage } = useSession()
  const { params, update, reset } = useEditorSettings()

  const cell = useMemo(
    () => measureCell(params.fontFamily, params.fontSize),
    [params.fontFamily, params.fontSize],
  )

  if (image === null) {
    return <p className="editor-empty">No image loaded.</p>
  }

  const region = resolveCropPixels(params.crop, image.width, image.height)
  const rows = computeRows(params.columns, region.width, region.height, cell)
  const output = computeCanvasSize(params.columns, rows, cell)

  return (
    <div className="editor-page">
      <header className="editor-header">
        <div className="editor-header__titles">
          <h1 className="editor-header__title">ASCII Studio</h1>
          <p className="editor-header__meta">
            <span className="editor-header__filename" title={image.name}>
              {image.name}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {image.width} × {image.height}
            </span>
          </p>
        </div>
        <button type="button" className="btn btn--ghost" onClick={() => setImage(null)}>
          Change image
        </button>
      </header>

      <div className="editor-body">
        <main className="editor-stage">
          <AsciiPreview image={image} params={params} cell={cell} />
          <p className="editor-stage__caption">
            {image.name} · Output {output.width} × {output.height} px
          </p>
        </main>

        <aside className="editor-side">
          <div className="editor-side__scroll">
            <CropPanel image={image} params={params} onChange={update} />
            <ControlPanel params={params} onChange={update} onReset={reset} />
          </div>
          <ExportBar image={image} params={params} cell={cell} />
        </aside>
      </div>
    </div>
  )
}
