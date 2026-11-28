import { useId, useState } from 'react'
import type { ReactElement } from 'react'
import { FULL_CROP, resolveCropPixels } from '../../core'
import type { AsciiParams, CropRect, LoadedImage } from '../../core'
import { CropDialog } from './CropDialog'
import { isFullCrop } from './cropMath'

interface CropPanelProps {
  readonly image: LoadedImage
  readonly params: AsciiParams
  readonly onChange: (patch: Partial<AsciiParams>) => void
}

type CropField = 'x' | 'y' | 'width' | 'height'

interface CropFieldControl {
  readonly field: CropField
  readonly label: string
}

const CROP_FIELDS: readonly CropFieldControl[] = [
  { field: 'x', label: 'X' },
  { field: 'y', label: 'Y' },
  { field: 'width', label: 'W' },
  { field: 'height', label: 'H' },
]

function toPercent(value: number): number {
  return Math.round(value * 1000) / 10
}

function withField(crop: CropRect, field: CropField, value: number): CropRect {
  switch (field) {
    case 'x':
      return { ...crop, x: value }
    case 'y':
      return { ...crop, y: value }
    case 'width':
      return { ...crop, width: value }
    case 'height':
      return { ...crop, height: value }
  }
}

export function CropPanel({ image, params, onChange }: CropPanelProps): ReactElement {
  const idPrefix = useId()
  const [isDialogOpen, setDialogOpen] = useState(false)
  const region = resolveCropPixels(params.crop, image.width, image.height)
  const isFull = isFullCrop(params.crop)

  function changeCrop(crop: CropRect): void {
    onChange({ crop })
  }

  function changeField(field: CropField, percent: number): void {
    if (Number.isNaN(percent)) return
    // normalizeParams clamps the result, so a half-typed value is allowed to be out of range here.
    onChange({ crop: withField(params.crop, field, percent / 100) })
  }

  return (
    <fieldset className="editor-section">
      <legend className="editor-section__legend">Crop</legend>

      <button
        type="button"
        className="btn editor-crop-panel__open"
        onClick={() => setDialogOpen(true)}
      >
        Crop image…
      </button>

      <div className="editor-crop-panel__fields">
        {CROP_FIELDS.map((control) => (
          <div key={control.field} className="editor-crop-panel__field">
            <label className="editor-crop-panel__label" htmlFor={`${idPrefix}-${control.field}`}>
              {control.label}
            </label>
            <input
              id={`${idPrefix}-${control.field}`}
              className="editor-crop-panel__input"
              type="number"
              min={0}
              max={100}
              step={0.5}
              value={toPercent(params.crop[control.field])}
              onChange={(event) => changeField(control.field, event.currentTarget.valueAsNumber)}
            />
          </div>
        ))}
      </div>

      <p className="editor-crop-panel__readout">
        {region.width} × {region.height} px of {image.width} × {image.height}
      </p>

      <button
        type="button"
        className="btn btn--ghost editor-crop-panel__reset"
        disabled={isFull}
        onClick={() => changeCrop(FULL_CROP)}
      >
        Reset crop
      </button>

      <p className="editor-section__hint">
        Open the crop dialog to adjust the frame with your finger or a mouse.
      </p>

      {isDialogOpen && (
        <CropDialog
          image={image}
          crop={params.crop}
          onApply={changeCrop}
          onClose={() => setDialogOpen(false)}
        />
      )}
    </fieldset>
  )
}
