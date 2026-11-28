import { useCallback, useId, useRef } from 'react'
import type { ChangeEvent, ReactElement } from 'react'
import { MAX_UPLOAD_BYTES, SUPPORTED_MIME_TYPES } from '../../core'
import { useImageUpload } from './useImageUpload'
import './upload.css'

const MIME_LABELS: Readonly<Record<string, string>> = {
  'image/png': 'PNG',
  'image/jpeg': 'JPEG',
  'image/webp': 'WebP',
  'image/gif': 'GIF',
}

const ACCEPT_ATTRIBUTE = SUPPORTED_MIME_TYPES.join(',')
const FORMAT_LIST = SUPPORTED_MIME_TYPES.map((mime) => MIME_LABELS[mime] ?? mime).join(', ')
const MAX_UPLOAD_MB = Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))

export function UploadPage(): ReactElement {
  const {
    isLoading,
    errorMessage,
    isDragging,
    selectFile,
    handleDragEnter,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  } = useImageUpload()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const hintId = useId()

  const handleChooseClick = useCallback((): void => {
    fileInputRef.current?.click()
  }, [])

  const handleInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      const file = event.target.files?.item(0) ?? null
      // Clearing the value lets the same file be picked again and still fire a change.
      event.target.value = ''
      if (file !== null) {
        void selectFile(file)
      }
    },
    [selectFile],
  )

  const dropzoneClass = ['card', 'upload-dropzone', isDragging ? 'upload-dropzone--active' : null]
    .filter((name): name is string => name !== null)
    .join(' ')

  return (
    <main className="upload-page">
      <div className="upload-shell">
        <header className="upload-header">
          <h1 className="upload-title">ASCII Studio</h1>
          <p className="upload-subtitle">
            Turn any image into colored ASCII art — entirely in your browser.
          </p>
        </header>

        <input
          ref={fileInputRef}
          hidden
          type="file"
          accept={ACCEPT_ATTRIBUTE}
          onChange={handleInputChange}
          tabIndex={-1}
        />

        <button
          type="button"
          className={dropzoneClass}
          onClick={handleChooseClick}
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          disabled={isLoading}
          aria-describedby={hintId}
        >
          <span className="upload-dropzone__title">Choose an image</span>
          <span className="upload-dropzone__subtitle">or drag and drop it here</span>
        </button>

        <p id={hintId} className="upload-hint">
          {FORMAT_LIST} · up to {MAX_UPLOAD_MB} MB
        </p>

        <p className="upload-status" role="status" aria-live="polite" aria-busy={isLoading}>
          {isLoading ? 'Reading image…' : '\u00A0'}
        </p>

        {errorMessage !== null && (
          <p className="upload-error" role="alert">
            {errorMessage}
          </p>
        )}
      </div>
    </main>
  )
}
