import { applyColor } from './colors.js'

export function paintPixel(pixels, x, y, color) {
  let changed = false
  const updated = pixels.map((pixel) => {
    if (pixel.masked || pixel.x !== x || pixel.y !== y) return pixel
    if (pixel.hex === color.hex) return pixel
    changed = true
    return applyColor(pixel, color)
  })
  return changed ? updated : pixels
}

export function replacePixelColor(pixels, sourceHex, color) {
  if (!sourceHex || sourceHex === color.hex) return pixels
  let changed = false
  const updated = pixels.map((pixel) => {
    if (pixel.masked || pixel.hex !== sourceHex) return pixel
    changed = true
    return applyColor(pixel, color)
  })
  return changed ? updated : pixels
}
