import { useEffect, useId, useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent, ReactElement } from 'react'
import { FULL_CROP } from '../../core'
import type { CropRect, LoadedImage } from '../../core'
import { CropSurface } from './CropSurface'
import { isFullCrop } from './cropMath'

interface CropDialogProps {
  readonly image: LoadedImage
  readonly crop: CropRect
  readonly onApply: (crop: CropRect) => void
  readonly onClose: () => void
}

export function CropDialog({ image, crop, onApply, onClose }: CropDialogProps): ReactElement {
  const dialogRef = useRef<HTMLDialogElement | null>(null)
  const titleId = useId()
  const [draft, setDraft] = useState(crop)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog === null) return

    // StrictMode mounts effects twice; showModal throws on an already-open dialog.
    if (!dialog.open) dialog.showModal()

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previousOverflow
      if (dialog.open) dialog.close()
    }
  }, [])

  function handleBackdropClick(event: ReactMouseEvent<HTMLDialogElement>): void {
    if (event.target === event.currentTarget) onClose()
  }

  function applyCrop(): void {
    onApply(draft)
    onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      className="crop-dialog"
      aria-labelledby={titleId}
      onCancel={onClose}
      onClick={handleBackdropClick}
    >
      <header className="crop-dialog__header">
        <h2 className="crop-dialog__title" id={titleId}>
          Crop image
        </h2>
        <button
          type="button"
          className="btn btn--ghost"
          disabled={isFullCrop(draft)}
          onClick={() => setDraft(FULL_CROP)}
        >
          Reset to full image
        </button>
      </header>

      <div className="crop-dialog__stage">
        <CropSurface image={image} crop={draft} onChange={setDraft} />
      </div>

      <footer className="crop-dialog__footer">
        <button type="button" className="btn" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn btn--primary" onClick={applyCrop}>
          Apply
        </button>
      </footer>
    </dialog>
  )
}
