import type { LoadedImage } from './types'

export const SUPPORTED_MIME_TYPES: readonly string[] = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]

export const MAX_UPLOAD_BYTES: number = 20 * 1024 * 1024

const BYTES_PER_MB = 1024 * 1024

export function validateImageFile(file: File): string | null {
  if (file.size === 0) {
    return 'That file is empty. Please choose an image that contains data.'
  }

  if (!SUPPORTED_MIME_TYPES.includes(file.type)) {
    const type = file.type.length > 0 ? file.type : 'unknown'
    return `Unsupported file type: ${type}. Please choose a PNG, JPEG, WebP or GIF image.`
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return `That image is too large. The limit is ${MAX_UPLOAD_BYTES / BYTES_PER_MB} MB.`
  }

  return null
}

export async function loadImageFile(file: File): Promise<LoadedImage> {
  const error = validateImageFile(file)
  if (error !== null) throw new Error(error)

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch (error) {
    throw new Error(`That image could not be decoded: ${file.name}. Try a different file.`, {
      cause: error,
    })
  }

  return {
    name: file.name,
    width: bitmap.width,
    height: bitmap.height,
    bitmap,
    previewUrl: URL.createObjectURL(file),
  }
}

export function releaseLoadedImage(image: LoadedImage): void {
  URL.revokeObjectURL(image.previewUrl)

  // Older Safari builds expose no `close`; releasing the URL above is the best that can be done there.
  if (typeof image.bitmap.close !== 'function') return
  image.bitmap.close()
}
