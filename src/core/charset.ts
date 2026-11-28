import type { CharsetId } from './types'

export interface Charset {
  readonly id: CharsetId
  readonly label: string
  readonly chars: string
}

const CLASSIC: Charset = {
  id: 'classic',
  label: 'Classic',
  chars: ' .:-=+*#%@',
}

export const CHARSETS: readonly Charset[] = [
  CLASSIC,
  { id: 'blocks', label: 'Blocks', chars: ' ░▒▓█' },
  { id: 'minimal', label: 'Minimal', chars: ' .:+#@' },
  {
    id: 'detailed',
    label: 'Detailed',
    chars: ' .\'`^",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@',
  },
  { id: 'binary', label: 'Binary', chars: ' 01' },
]

// `classic` is the documented default, so an unknown id degrades to the ramp the UI shows first.
export function getCharset(id: CharsetId): Charset {
  const found = CHARSETS.find((entry) => entry.id === id)
  return found ?? CLASSIC
}

export function pickChar(chars: string, luminance: number, invert: boolean): string {
  if (chars.length === 0) return ' '

  const clamped = Number.isFinite(luminance) ? Math.min(255, Math.max(0, luminance)) : 0
  const index = Math.round((clamped / 255) * (chars.length - 1))
  const safeIndex = Math.min(chars.length - 1, Math.max(0, index))
  return chars[invert ? chars.length - 1 - safeIndex : safeIndex]
}
