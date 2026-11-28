import { useCallback, useRef, useState } from 'react'
import type { DragEvent } from 'react'
import { loadImageFile } from '../../core'
import { useSession } from '../../state/session'

type UploadState =
  | { readonly status: 'idle' }
  | { readonly status: 'loading' }
  | { readonly status: 'error'; readonly message: string }

const FALLBACK_ERROR = 'That image could not be loaded.'

export interface ImageUploadApi {
  readonly isLoading: boolean
  readonly errorMessage: string | null
  readonly isDragging: boolean
  readonly selectFile: (file: File) => Promise<void>
  readonly handleDragEnter: (event: DragEvent<HTMLElement>) => void
  readonly handleDragOver: (event: DragEvent<HTMLElement>) => void
  readonly handleDragLeave: (event: DragEvent<HTMLElement>) => void
  readonly handleDrop: (event: DragEvent<HTMLElement>) => void
}

export function useImageUpload(): ImageUploadApi {
  const { setImage } = useSession()
  const [state, setState] = useState<UploadState>({ status: 'idle' })
  const [isDragging, setIsDragging] = useState(false)
  // Drag events fire per element, so a counter keeps the dropzone active while the
  // pointer crosses its children instead of flickering off on every child dragleave.
  const dragDepth = useRef(0)

  const selectFile = useCallback(
    async (file: File): Promise<void> => {
      setState({ status: 'loading' })
      let outcome: UploadState = { status: 'idle' }
      try {
        setImage(await loadImageFile(file))
      } catch (error) {
        outcome = {
          status: 'error',
          message: error instanceof Error ? error.message : FALLBACK_ERROR,
        }
      } finally {
        // Runs for both success and failure, so the loading state can never stick.
        setState(outcome)
      }
    },
    [setImage],
  )

  const handleDragEnter = useCallback((event: DragEvent<HTMLElement>): void => {
    event.preventDefault()
    dragDepth.current += 1
    setIsDragging(true)
  }, [])

  const handleDragOver = useCallback((event: DragEvent<HTMLElement>): void => {
    event.preventDefault()
  }, [])

  const handleDragLeave = useCallback((event: DragEvent<HTMLElement>): void => {
    event.preventDefault()
    dragDepth.current = Math.max(0, dragDepth.current - 1)
    if (dragDepth.current === 0) {
      setIsDragging(false)
    }
  }, [])

  const handleDrop = useCallback(
    (event: DragEvent<HTMLElement>): void => {
      event.preventDefault()
      dragDepth.current = 0
      setIsDragging(false)
      const file = event.dataTransfer.files.item(0)
      if (file === null) return
      void selectFile(file)
    },
    [selectFile],
  )

  return {
    isLoading: state.status === 'loading',
    errorMessage: state.status === 'error' ? state.message : null,
    isDragging,
    selectFile,
    handleDragEnter,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  }
}
