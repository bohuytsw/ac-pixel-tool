import test from 'node:test'
import assert from 'node:assert/strict'
import { GRID_HEIGHT, GRID_WIDTH, MAX_COLORS } from '../src/constants.js'
import { preparePalette } from '../src/utils/colors.js'
import { isShadowPixel } from '../src/utils/grid.js'
import { quantizeRgbaPixels } from '../src/utils/pixelPipeline.js'

function createRgba(getColor, width = GRID_WIDTH, height = GRID_HEIGHT) {
  const rgba = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4
      const [r, g, b] = getColor(x, y)
      rgba.set([r, g, b, 255], offset)
    }
  }
  return rgba
}

test('excludes masked pixels before building the limited palette', () => {
  const palette = preparePalette([
    { hex: '#ff0000', r: 255, g: 0, b: 0, HUE: 1, VIVIDNESS: 15, BRIGHTNESS: 15 },
    { hex: '#0000ff', r: 0, g: 0, b: 255, HUE: 20, VIVIDNESS: 15, BRIGHTNESS: 15 },
  ])
  const rgba = createRgba((x, y) => isShadowPixel(x, y) ? [0, 0, 255] : [255, 0, 0])
  const result = quantizeRgbaPixels(rgba, palette)

  assert.deepEqual(result.palette.map((color) => color.hex), ['#ff0000'])
  assert.equal(result.pixels.length, GRID_WIDTH * GRID_HEIGHT)
  assert.ok(result.pixels.filter((pixel) => pixel.masked).every((pixel) => pixel.hex === '#ff0000'))
})

test('full pipeline never produces more than fifteen drawable colors', () => {
  const sourceColors = Array.from({ length: 20 }, (_, index) => ({
    hex: `#${(index * 700000 + 12345).toString(16).slice(-6).padStart(6, '0')}`,
    r: (index * 43) % 256,
    g: (index * 79) % 256,
    b: (index * 127) % 256,
    HUE: index + 1,
    VIVIDNESS: 10,
    BRIGHTNESS: 10,
  }))
  const rgba = createRgba((x, y) => {
    const color = sourceColors[(x + y) % sourceColors.length]
    return [color.r, color.g, color.b]
  })
  const result = quantizeRgbaPixels(rgba, preparePalette(sourceColors))
  const drawableColors = new Set(
    result.pixels.filter((pixel) => !pixel.masked).map((pixel) => pixel.hex),
  )

  assert.ok(result.palette.length <= MAX_COLORS)
  assert.ok(drawableColors.size <= MAX_COLORS)
})

test('pipeline applies the selected dress-back neckline', () => {
  const palette = preparePalette([
    { hex: '#ff0000', r: 255, g: 0, b: 0, HUE: 1, VIVIDNESS: 15, BRIGHTNESS: 15 },
  ])
  const result = quantizeRgbaPixels(
    createRgba(() => [255, 0, 0]),
    palette,
    'dress-back',
  )

  assert.equal(result.pixels[0 * GRID_WIDTH + 13].masked, true)
  assert.equal(result.pixels[1 * GRID_WIDTH + 14].masked, true)
  assert.equal(result.pixels[2 * GRID_WIDTH + 14].masked, false)
})

test('pipeline generates the 30 by 30 dress-sleeves grid', () => {
  const palette = preparePalette([
    { hex: '#ff0000', r: 255, g: 0, b: 0, HUE: 1, VIVIDNESS: 15, BRIGHTNESS: 15 },
  ])
  const result = quantizeRgbaPixels(
    createRgba(() => [255, 0, 0], 30, 30),
    palette,
    'dress-sleeves',
  )

  assert.equal(result.pixels.length, 30 * 30)
  assert.equal(result.pixels[0].masked, true)
  assert.equal(result.pixels[9].masked, false)
  assert.equal(result.pixels[29].masked, true)
  assert.equal(result.pixels[5 * 30].masked, false)
  assert.deepEqual(result.pixels.at(-1), {
    ...result.pixels.at(-1),
    x: 29,
    y: 29,
  })
})

test('rejects buffers with the wrong dimensions', () => {
  assert.throws(
    () => quantizeRgbaPixels(new Uint8ClampedArray(4), [{ hex: '#000', r: 0, g: 0, b: 0 }]),
    RangeError,
  )
})
