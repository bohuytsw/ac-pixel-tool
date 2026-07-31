import test from 'node:test'
import assert from 'node:assert/strict'
import { getTemplateDefinition, GRID_HEIGHT, GRID_WIDTH } from '../src/constants.js'
import { isShadowPixel } from '../src/utils/grid.js'
import { createProjectFile, parseProjectFile, validateProjectPalette } from '../src/utils/projectFile.js'

function validPixels(template = 'dress-front') {
  const { width, height } = getTemplateDefinition(template)
  return Array.from({ length: width * height }, (_, index) => {
    const x = index % width
    const y = Math.floor(index / width)
    return {
      x, y,
      hex: '#FF0000',
      HUE: 1,
      VIVIDNESS: 15,
      BRIGHTNESS: 15,
      r: 255,
      g: 0,
      b: 0,
      masked: isShadowPixel(x, y, template),
    }
  })
}

test('project files round-trip pixels and source preview', () => {
  const sourcePreview = 'data:image/png;base64,AAAA'
  const file = createProjectFile({ pixels: validPixels(), sourcePreview })
  const parsed = parseProjectFile(JSON.stringify(file))
  assert.equal(parsed.pixels.length, GRID_WIDTH * GRID_HEIGHT)
  assert.equal(parsed.sourcePreview, sourcePreview)
  assert.equal(parsed.pixels[0].hex, '#FF0000')
})

test('dress-back projects preserve their template and mask', () => {
  const file = createProjectFile({
    pixels: validPixels('dress-back'),
    template: 'dress-back',
  })
  const parsed = parseProjectFile(JSON.stringify(file))

  assert.equal(parsed.template, 'dress-back')
  assert.equal(parsed.pixels[13].masked, true)
  assert.equal(parsed.pixels[2 * GRID_WIDTH + 14].masked, false)
})

test('legacy pro-shirt projects migrate to dress-front', () => {
  const file = createProjectFile({ pixels: validPixels() })
  file.template = 'pro-shirt'
  const parsed = parseProjectFile(JSON.stringify(file))

  assert.equal(parsed.template, 'dress-front')
})

test('dress-sleeves projects use a 30 by 30 grid', () => {
  const file = createProjectFile({
    pixels: validPixels('dress-sleeves'),
    template: 'dress-sleeves',
  })
  const parsed = parseProjectFile(JSON.stringify(file))

  assert.deepEqual(file.grid, { width: 30, height: 30 })
  assert.equal(parsed.template, 'dress-sleeves')
  assert.equal(parsed.pixels.length, 30 * 30)
  assert.equal(parsed.pixels[0].masked, true)
  assert.equal(parsed.pixels[9].masked, false)
  assert.equal(parsed.pixels[5 * 30].masked, false)
})

test('project parser rejects unsupported versions', () => {
  const file = createProjectFile({ pixels: validPixels() })
  file.version = 99
  assert.throws(() => parseProjectFile(JSON.stringify(file)), /not supported/)
})

test('project parser rejects modified mask values', () => {
  const file = createProjectFile({ pixels: validPixels() })
  file.pixels[0].masked = !file.pixels[0].masked
  assert.throws(() => parseProjectFile(JSON.stringify(file)), /mask/)
})

test('project creator requires a complete grid', () => {
  assert.throws(() => createProjectFile({ pixels: [] }), /complete pixel grid/)
})

test('palette validation rejects colors that are not canonical game entries', () => {
  const pixels = validPixels()
  const palette = new Map([['#FF0000', pixels[0]]])
  assert.equal(validateProjectPalette(pixels, palette), true)
  pixels[10] = { ...pixels[10], HUE: 2 }
  assert.throws(() => validateProjectPalette(pixels, palette), /game palette/)
})
