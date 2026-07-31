import { buildColorStats } from './colors.js'

export function createPatternCsv(pixels) {
  if (!Array.isArray(pixels) || pixels.length === 0) {
    throw new Error('A complete pixel grid is required to export a pattern')
  }
  const width = Math.max(...pixels.map((pixel) => pixel.x)) + 1
  const height = Math.max(...pixels.map((pixel) => pixel.y)) + 1
  if (width * height !== pixels.length) {
    throw new Error('A complete pixel grid is required to export a pattern')
  }

  const colors = buildColorStats(pixels.filter((pixel) => !pixel.masked))
  const colorIndexes = new Map(colors.map((color, index) => [color.hex, index + 1]))
  const lines = [
    ['AC Pixel Studio Pattern'],
    ['Width', width],
    ['Height', height],
    ['Colors', colors.length],
    [],
    ['Palette Index', 'HEX', 'HUE', 'VIVIDNESS', 'BRIGHTNESS', 'Pixel Count'],
    ...colors.map((color, index) => [
      index + 1,
      color.hex,
      color.HUE,
      color.VIVIDNESS,
      color.BRIGHTNESS,
      color.count,
    ]),
    [],
    ['Grid (palette indexes; X = masked)'],
    ['Row', ...Array.from({ length: width }, (_, index) => index + 1)],
  ]

  for (let y = 0; y < height; y += 1) {
    const row = [y + 1]
    for (let x = 0; x < width; x += 1) {
      const pixel = pixels[y * width + x]
      row.push(pixel.masked ? 'X' : colorIndexes.get(pixel.hex))
    }
    lines.push(row)
  }

  return lines.map((row) => row.join(',')).join('\r\n')
}
