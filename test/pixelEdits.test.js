import test from 'node:test'
import assert from 'node:assert/strict'
import { paintPixel, replacePixelColor } from '../src/utils/pixelEdits.js'

const red = { hex: '#ff0000', r: 255, g: 0, b: 0, HUE: 1, VIVIDNESS: 15, BRIGHTNESS: 15 }
const blue = { hex: '#0000ff', r: 0, g: 0, b: 255, HUE: 20, VIVIDNESS: 15, BRIGHTNESS: 15 }

function pixels() {
  return [
    { x: 0, y: 0, masked: false, ...red },
    { x: 1, y: 0, masked: false, ...red },
    { x: 2, y: 0, masked: true, ...red },
  ]
}

test('paint changes only the requested drawable pixel', () => {
  const result = paintPixel(pixels(), 1, 0, blue)
  assert.deepEqual(result.map((pixel) => pixel.hex), ['#ff0000', '#0000ff', '#ff0000'])
})

test('paint never changes a masked pixel', () => {
  const source = pixels()
  const result = paintPixel(source, 2, 0, blue)
  assert.ok(result.every((pixel) => pixel.hex === '#ff0000'))
  assert.equal(result, source)
})

test('replace color changes every drawable match but preserves the mask', () => {
  const result = replacePixelColor(pixels(), red.hex, blue)
  assert.deepEqual(result.map((pixel) => pixel.hex), ['#0000ff', '#0000ff', '#ff0000'])
})

test('replace returns the original array for a no-op', () => {
  const source = pixels()
  assert.equal(replacePixelColor(source, red.hex, red), source)
})
