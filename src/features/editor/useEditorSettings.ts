import { useCallback, useState } from 'react'
import { DEFAULT_PARAMS, normalizeParams } from '../../core'
import type { AsciiParams } from '../../core'

export interface EditorSettings {
  readonly params: AsciiParams
  readonly update: (patch: Partial<AsciiParams>) => void
  readonly reset: () => void
}

export function useEditorSettings(): EditorSettings {
  const [params, setParams] = useState<AsciiParams>(DEFAULT_PARAMS)

  const update = useCallback((patch: Partial<AsciiParams>) => {
    setParams((current) => normalizeParams({ ...current, ...patch }))
  }, [])

  const reset = useCallback(() => {
    setParams(DEFAULT_PARAMS)
  }, [])

  return { params, update, reset }
}
