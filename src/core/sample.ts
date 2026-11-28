import type { PixelRect, SourceImage } from './types'

export function sampleImage(
  source: SourceImage,
  columns: number,
  rows: number,
  region: PixelRect,
): Uint8ClampedArray {
  const canvas = document.createElement('canvas')
  canvas.width = columns
  canvas.height = rows

  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Unable to sample the image: the 2D canvas context is unavailable.')

  // The browser's own high-quality downscale is the box filter; averaging by hand would be slower
  // and produce the same result.
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(
    source.source,
    region.x,
    region.y,
    region.width,
    region.height,
    0,
    0,
    canvas.width,
    canvas.height,
  )

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  return new Uint8ClampedArray(imageData.data)
}
