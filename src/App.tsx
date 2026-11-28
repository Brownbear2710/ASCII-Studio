import type { ReactElement } from 'react'
import { EditorPage } from './features/editor/EditorPage'
import { UploadPage } from './features/upload/UploadPage'
import { useSession } from './state/session'

export function App(): ReactElement {
  const { image } = useSession()

  return <>{image === null ? <UploadPage /> : <EditorPage />}</>
}
