const UNSAFE_FILENAME_PATTERN = /[^\w-]+/g
const EDGE_DASH_PATTERN = /^-+|-+$/g
const EXTENSION_PATTERN = /\.[^.]*$/
const FALLBACK_FILENAME = 'ascii-export.png'

export function buildExportFilename(sourceName: string): string {
  const baseName = sourceName.split(/[\\/]/).pop() ?? ''
  const withoutExtension = baseName.replace(EXTENSION_PATTERN, '')
  const safe = withoutExtension.replace(UNSAFE_FILENAME_PATTERN, '-').replace(EDGE_DASH_PATTERN, '')

  return safe.length > 0 ? `ascii-${safe}.png` : FALLBACK_FILENAME
}

export function downloadCanvasAsPng(canvas: HTMLCanvasElement, filename: string): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('The canvas could not be encoded as a PNG. Please try exporting again.'))
        return
      }

      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      link.rel = 'noopener'
      document.body.appendChild(link)
      link.click()
      link.remove()

      // Some browsers start reading the blob asynchronously; revoking on the next tick keeps the
      // download valid while still releasing the URL promptly.
      window.setTimeout(() => URL.revokeObjectURL(url), 0)
      resolve()
    }, 'image/png')
  })
}
