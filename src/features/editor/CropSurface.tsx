import { useLayoutEffect, useRef, useState } from 'react'
import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
  ReactElement,
} from 'react'
import type { CropRect, LoadedImage } from '../../core'
import {
  CROP_HANDLES,
  createCrop,
  isCropHandle,
  mapPointer,
  moveCrop,
  resizeCrop,
} from './cropMath'
import type { CropHandle, UnitPoint } from './cropMath'

interface CropSurfaceProps {
  readonly image: LoadedImage
  readonly crop: CropRect
  readonly onChange: (crop: CropRect) => void
}

interface Size {
  readonly width: number
  readonly height: number
}

type DragMode =
  | { readonly kind: 'create'; readonly anchor: UnitPoint }
  | { readonly kind: 'move'; readonly origin: UnitPoint; readonly start: CropRect }
  | { readonly kind: 'resize'; readonly handle: CropHandle; readonly start: CropRect }

const ARROW_STEP = 0.01

/**
 * Contain fit of the bitmap inside the measured stage: the smaller of the two axis ratios wins, so
 * the aspect is exact and both upscaling (small images) and downscaling (large ones) happen here.
 * A degenerate area falls back to the natural size instead of producing NaN or a zero-width box.
 */
function fitContain(natural: Size, area: Size): Size {
  const naturalWidth = Math.max(1, natural.width)
  const naturalHeight = Math.max(1, natural.height)

  const isUsable =
    Number.isFinite(area.width) &&
    Number.isFinite(area.height) &&
    area.width > 0 &&
    area.height > 0
  if (!isUsable) return { width: naturalWidth, height: naturalHeight }

  const scale = Math.min(area.width / naturalWidth, area.height / naturalHeight)
  return {
    width: Math.max(1, Math.round(naturalWidth * scale)),
    height: Math.max(1, Math.round(naturalHeight * scale)),
  }
}

function readHandle(target: EventTarget | null): CropHandle | null {
  if (!(target instanceof Element)) return null

  const element = target.closest('[data-handle]')
  if (element === null) return null

  const value = element.getAttribute('data-handle')
  return isCropHandle(value) ? value : null
}

function isInsideFrame(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  return target.closest('.crop-dialog__frame') !== null
}

function resolveDrag(drag: DragMode, point: UnitPoint): CropRect {
  if (drag.kind === 'create') return createCrop(drag.anchor, point)
  if (drag.kind === 'resize') return resizeCrop(drag.start, drag.handle, point)
  return moveCrop(drag.start, point.x - drag.origin.x, point.y - drag.origin.y)
}

function isSameSize(a: Size | null, b: Size): boolean {
  return a !== null && a.width === b.width && a.height === b.height
}

export function CropSurface({ image, crop, onChange }: CropSurfaceProps): ReactElement {
  const [drag, setDrag] = useState<DragMode | null>(null)
  const [area, setArea] = useState<Size | null>(null)
  const areaRef = useRef<HTMLDivElement | null>(null)

  // The image box is derived from the measured area, so the observer must run once before the
  // first paint; otherwise the dialog flashes the unscaled bitmap.
  useLayoutEffect(() => {
    const element = areaRef.current
    if (element === null) return

    function store(width: number, height: number): void {
      const next = { width, height }
      setArea((previous) => (isSameSize(previous, next) ? previous : next))
    }

    // The area owns no padding or border, so its border box is already the content box.
    const initial = element.getBoundingClientRect()
    store(initial.width, initial.height)

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (entry === undefined) return
      store(entry.contentRect.width, entry.contentRect.height)
    })
    observer.observe(element)

    return () => observer.disconnect()
  }, [])

  const display = fitContain(
    { width: image.width, height: image.height },
    area ?? { width: 0, height: 0 },
  )

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>): void {
    if (event.button !== 0) return

    const surface = event.currentTarget
    const point = mapPointer(surface.getBoundingClientRect(), event.clientX, event.clientY)
    if (point === null) return

    const handle = readHandle(event.target)
    let mode: DragMode
    if (handle !== null) {
      mode = { kind: 'resize', handle, start: crop }
    } else if (isInsideFrame(event.target)) {
      mode = { kind: 'move', origin: point, start: crop }
    } else {
      mode = { kind: 'create', anchor: point }
      onChange(createCrop(point, point))
    }

    surface.setPointerCapture(event.pointerId)
    setDrag(mode)
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>): void {
    if (drag === null) return

    const point = mapPointer(event.currentTarget.getBoundingClientRect(), event.clientX, event.clientY)
    if (point === null) return

    onChange(resolveDrag(drag, point))
  }

  function finishDrag(event: ReactPointerEvent<HTMLDivElement>): void {
    if (drag === null) return

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    setDrag(null)
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>): void {
    const step = event.shiftKey ? ARROW_STEP * 10 : ARROW_STEP
    const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0
    const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0
    if (dx === 0 && dy === 0) return

    event.preventDefault()
    onChange(moveCrop(crop, dx, dy))
  }

  const frameStyle = {
    left: `${crop.x * 100}%`,
    top: `${crop.y * 100}%`,
    width: `${crop.width * 100}%`,
    height: `${crop.height * 100}%`,
  }

  return (
    <div className="crop-dialog__area" ref={areaRef}>
      <div
        className="crop-dialog__canvas"
        style={{ width: `${display.width}px`, height: `${display.height}px` }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
      >
        <img
          className="crop-dialog__image"
          src={image.previewUrl}
          alt=""
          width={image.width}
          height={image.height}
          draggable={false}
        />
        <div
          className="crop-dialog__frame"
          role="group"
          tabIndex={0}
          aria-label="Crop frame"
          style={frameStyle}
          onKeyDown={handleKeyDown}
        >
          {CROP_HANDLES.map((handle) => (
            <span
              key={handle}
              className={`crop-dialog__handle crop-dialog__handle--${handle}`}
              data-handle={handle}
              aria-hidden="true"
            />
          ))}
        </div>
      </div>
    </div>
  )
}
