import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { releaseLoadedImage } from '../core'
import type { LoadedImage } from '../core'

export interface SessionApi {
  readonly image: LoadedImage | null
  readonly setImage: (image: LoadedImage | null) => void
}

const SessionContext = createContext<SessionApi | null>(null)

export function SessionProvider(props: { readonly children: ReactNode }): ReactElement {
  const [image, setImageState] = useState<LoadedImage | null>(null)
  // A ref mirrors the committed image so setImage can release the previous bitmap
  // before React applies the next render; state alone is stale inside the callback.
  const imageRef = useRef<LoadedImage | null>(null)

  const setImage = useCallback((next: LoadedImage | null): void => {
    const previous = imageRef.current
    if (previous !== null && previous !== next) {
      releaseLoadedImage(previous)
    }
    imageRef.current = next
    setImageState(next)
  }, [])

  const value = useMemo<SessionApi>(() => ({ image, setImage }), [image, setImage])

  // No unmount cleanup: the only unmount path is the tab closing, and releasing the
  // bitmap during StrictMode's mount/unmount probe would destroy an image still in use.
  return <SessionContext.Provider value={value}>{props.children}</SessionContext.Provider>
}

export function useSession(): SessionApi {
  const session = useContext(SessionContext)
  if (session === null) {
    throw new Error('useSession must be used inside a <SessionProvider>.')
  }
  return session
}
