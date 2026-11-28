import { useId } from 'react'
import type { ReactElement } from 'react'
import { CHARSETS, DEFAULT_PARAMS, PARAM_LIMITS } from '../../core'
import type { AsciiParams, CharsetId } from '../../core'

interface ControlPanelProps {
  readonly params: AsciiParams
  readonly onChange: (patch: Partial<AsciiParams>) => void
  readonly onReset: () => void
}

type ToneField = 'brightness' | 'contrast' | 'gamma' | 'saturation'

interface ToneControl {
  readonly field: ToneField
  readonly label: string
  readonly step: number
  readonly readout: (value: number) => string
}

function signedReadout(value: number): string {
  const rounded = Math.round(value)
  return rounded > 0 ? `+${rounded}` : `${rounded}`
}

function decimalReadout(value: number): string {
  return value.toFixed(2)
}

const TONE_CONTROLS: readonly ToneControl[] = [
  { field: 'brightness', label: 'Brightness', step: 1, readout: signedReadout },
  { field: 'contrast', label: 'Contrast', step: 1, readout: signedReadout },
  { field: 'gamma', label: 'Gamma', step: 0.05, readout: decimalReadout },
  { field: 'saturation', label: 'Saturation', step: 0.05, readout: decimalReadout },
]

function toCharsetId(value: string): CharsetId {
  const match = CHARSETS.find((entry) => entry.id === value)
  return match ? match.id : DEFAULT_PARAMS.charsetId
}

export function ControlPanel({ params, onChange, onReset }: ControlPanelProps): ReactElement {
  const idPrefix = useId()

  return (
    <div className="editor-panel">
      <fieldset className="editor-section">
        <legend className="editor-section__legend">Resolution</legend>

        <div className="editor-field">
          <div className="editor-field__head">
            <label className="editor-field__label" htmlFor={`${idPrefix}-columns`}>
              Columns
            </label>
            <output className="editor-field__value" htmlFor={`${idPrefix}-columns`}>
              {params.columns}
            </output>
          </div>
          <input
            id={`${idPrefix}-columns`}
            type="range"
            min={PARAM_LIMITS.columns[0]}
            max={PARAM_LIMITS.columns[1]}
            step={1}
            value={params.columns}
            onChange={(event) => onChange({ columns: event.currentTarget.valueAsNumber })}
          />
        </div>

        <div className="editor-field">
          <div className="editor-field__head">
            <label className="editor-field__label" htmlFor={`${idPrefix}-font-size`}>
              Font size
            </label>
            <output className="editor-field__value" htmlFor={`${idPrefix}-font-size`}>
              {Math.round(params.fontSize)} px
            </output>
          </div>
          <input
            id={`${idPrefix}-font-size`}
            type="range"
            min={PARAM_LIMITS.fontSize[0]}
            max={PARAM_LIMITS.fontSize[1]}
            step={1}
            value={params.fontSize}
            onChange={(event) => onChange({ fontSize: event.currentTarget.valueAsNumber })}
          />
        </div>
      </fieldset>

      <fieldset className="editor-section">
        <legend className="editor-section__legend">Tone</legend>
        <p className="editor-section__hint">
          Brightness, contrast, and gamma shape the grayscale ramp. Saturation shapes the glyph
          colors.
        </p>

        {TONE_CONTROLS.map((control) => (
          <div key={control.field} className="editor-field">
            <div className="editor-field__head">
              <label className="editor-field__label" htmlFor={`${idPrefix}-${control.field}`}>
                {control.label}
              </label>
              <output
                className="editor-field__value"
                htmlFor={`${idPrefix}-${control.field}`}
              >
                {control.readout(params[control.field])}
              </output>
            </div>
            <input
              id={`${idPrefix}-${control.field}`}
              type="range"
              min={PARAM_LIMITS[control.field][0]}
              max={PARAM_LIMITS[control.field][1]}
              step={control.step}
              value={params[control.field]}
              onChange={(event) => onChange({ [control.field]: event.currentTarget.valueAsNumber })}
            />
          </div>
        ))}
      </fieldset>

      <fieldset className="editor-section">
        <legend className="editor-section__legend">Color</legend>

        <div className="editor-radios">
          <label className="editor-radio">
            <input
              type="radio"
              name="editor-color-mode"
              value="source"
              checked={params.colorMode === 'source'}
              onChange={() => onChange({ colorMode: 'source' })}
            />
            <span>Source colors</span>
          </label>
          <label className="editor-radio">
            <input
              type="radio"
              name="editor-color-mode"
              value="mono"
              checked={params.colorMode === 'mono'}
              onChange={() => onChange({ colorMode: 'mono' })}
            />
            <span>Single color</span>
          </label>
        </div>

        <div className="editor-field editor-field--inline">
          <label className="editor-field__label" htmlFor={`${idPrefix}-foreground`}>
            Glyph color
          </label>
          <input
            id={`${idPrefix}-foreground`}
            className="editor-color"
            type="color"
            value={params.foreground}
            disabled={params.colorMode !== 'mono'}
            onChange={(event) => onChange({ foreground: event.currentTarget.value })}
          />
        </div>

        <div className="editor-field editor-field--inline">
          <label className="editor-field__label" htmlFor={`${idPrefix}-background`}>
            Background
          </label>
          <input
            id={`${idPrefix}-background`}
            className="editor-color"
            type="color"
            value={params.background}
            onChange={(event) => onChange({ background: event.currentTarget.value })}
          />
        </div>
      </fieldset>

      <fieldset className="editor-section">
        <legend className="editor-section__legend">Characters</legend>

        <div className="editor-field">
          <label className="editor-field__label" htmlFor={`${idPrefix}-charset`}>
            Character set
          </label>
          <select
            id={`${idPrefix}-charset`}
            className="editor-select"
            value={params.charsetId}
            onChange={(event) => onChange({ charsetId: toCharsetId(event.currentTarget.value) })}
          >
            {CHARSETS.map((charset) => (
              <option key={charset.id} value={charset.id}>
                {charset.label}
              </option>
            ))}
          </select>
        </div>

        <label className="editor-check">
          <input
            type="checkbox"
            checked={params.invert}
            onChange={(event) => onChange({ invert: event.currentTarget.checked })}
          />
          <span>Invert ramp</span>
        </label>
      </fieldset>

      <button type="button" className="btn btn--ghost editor-reset" onClick={onReset}>
        Reset settings
      </button>
    </div>
  )
}
