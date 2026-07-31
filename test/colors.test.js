import test from 'node:test'
import assert from 'node:assert/strict'
import {
  findNearestColor,
  limitPalette,
  preparePalette,
  rgbToOklab,
} from '../src/utils/colors.js'

test('converts sRGB endpoints to expected Oklab values', () => {
  assert.deepEqual(rgbToOklab(0, 0, 0), { L: 0, a: 0, b: 0 })
  const white = rgbToOklab(255, 255, 255)
  assert.ok(Math.abs(white.L - 1) < 1e-7)
  assert.ok(Math.abs(white.a) < 1e-7)
  assert.ok(Math.abs(white.b) < 1e-7)
})

test('deduplicates identical game colors while preserving canonical parameters', () => {
  const prepared = preparePalette([
    { hex: '#000000', r: 0, g: 0, b: 0, HUE: 1 },
    { hex: '#000000', r: 0, g: 0, b: 0, HUE: 30 },
    { hex: '#ffffff', r: 255, g: 255, b: 255, HUE: 1 },
  ])
  assert.equal(prepared.length, 2)
  assert.equal(prepared[0].HUE, 1)
})

test('returns an exact palette match', () => {
  const prepared = preparePalette([
    { hex: '#ff0000', r: 255, g: 0, b: 0 },
    { hex: '#00ff00', r: 0, g: 255, b: 0 },
  ])
  assert.equal(findNearestColor(255, 0, 0, prepared).hex, '#ff0000')
})

test('limits generated palettes to fifteen perceptually distinct colors', () => {
  const pixels = Array.from({ length: 30 }, (_, index) => ({
    x: index,
    y: 0,
    hex: `#${index.toString(16).padStart(6, '0')}`,
    r: index * 8,
    g: 255 - index * 8,
    b: index * 4,
  }))
  assert.equal(limitPalette(pixels).length, 15)
})

test('keeps the most frequently used color as the first palette anchor', () => {
  const frequent = { x: 0, y: 0, hex: '#808080', r: 128, g: 128, b: 128 }
  const pixels = [
    ...Array.from({ length: 20 }, () => ({ ...frequent })),
    ...Array.from({ length: 20 }, (_, index) => ({
      x: index,
      y: 1,
      hex: `#${(index * 1000 + 1).toString(16).padStart(6, '0')}`,
      r: index * 10,
      g: 255 - index * 10,
      b: index * 5,
    })),
  ]
  assert.equal(limitPalette(pixels)[0].hex, frequent.hex)
})

test('reserves a slot for a perceptually important color outside a dense cluster', () => {
  const clusteredPixels = Array.from({ length: 16 }, (_, index) => {
    const value = 110 + index
    const color = { hex: `#${value.toString(16).repeat(3)}`, r: value, g: value, b: value }
    return Array.from({ length: 10 }, () => ({ ...color, x: index, y: 0 }))
  }).flat()
  const blue = Array.from({ length: 9 }, () => ({
    x: 0, y: 1, hex: '#0000ff', r: 0, g: 0, b: 255,
  }))
  assert.ok(limitPalette([...clusteredPixels, ...blue]).some((color) => color.hex === '#0000ff'))
})
