export type CharsetId = 'classic' | 'blocks' | 'minimal' | 'detailed' | 'binary'
export type ColorMode = 'source' | 'mono'

export interface CropRect {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

export interface PixelRect {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

export interface AsciiParams {
  columns: number
  fontSize: number
  fontFamily: string
  brightness: number
  contrast: number
  gamma: number
  saturation: number
  invert: boolean
  charsetId: CharsetId
  colorMode: ColorMode
  foreground: string
  background: string
  crop: CropRect
}

export interface SourceImage {
  readonly width: number
  readonly height: number
  readonly source: CanvasImageSource
}

export interface CellSize {
  readonly cellW: number
  readonly cellH: number
}

export interface AsciiCell {
  readonly char: string
  readonly r: number
  readonly g: number
  readonly b: number
}

export interface AsciiGrid {
  readonly columns: number
  readonly rows: number
  readonly cells: readonly AsciiCell[]
  readonly cell: CellSize
}

export interface LoadedImage {
  readonly name: string
  readonly width: number
  readonly height: number
  readonly bitmap: ImageBitmap
  readonly previewUrl: string
}
