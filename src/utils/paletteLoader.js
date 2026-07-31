import { preparePalette } from './colors.js'

let palettePromise

export function loadGamePalette() {
  if (!palettePromise) {
    palettePromise = import('../data/acnh_palette.generated.json').then(({ default: colors }) => {
      const matching = preparePalette(colors)
      return {
        matching,
        byHex: new Map(matching.map((color) => [color.hex, color])),
      }
    })
  }
  return palettePromise
}
