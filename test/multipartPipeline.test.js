import test from 'node:test'
import assert from 'node:assert/strict'
import {
  getTemplateDefinition,
  MAX_COLORS,
  REQUIRED_PART_IDS,
} from '../src/constants.js'
import { preparePalette } from '../src/utils/colors.js'
import {
  buildSharedPalette,
  finalizeSharedDesign,
  preparePartPixels,
  remapPartToSharedPalette,
} from '../src/utils/pixelPipeline.js'

function sourcePalette(count = 24) {
  return preparePalette(Array.from({ length: count }, (_, index) => {
    const r = (index * 67 + 11) % 256
    const g = (index * 97 + 23) % 256
    const b = (index * 131 + 37) % 256
    return {
      hex: `#${[r, g, b].map((value) => value.toString(16).padStart(2, '0')).join('')}`,
      r,
      g,
      b,
      HUE: (index % 30) + 1,
      VIVIDNESS: (index % 15) + 1,
      BRIGHTNESS: ((index * 3) % 15) + 1,
    }
  }))
}

function createRgba(templateId, colors, getColor = (_x, _y, index) => colors[index % colors.length]) {
  const { width, height } = getTemplateDefinition(templateId)
  const rgba = new Uint8ClampedArray(width * height * 4)
  for (let index = 0; index < width * height; index += 1) {
    const x = index % width
    const y = Math.floor(index / width)
    const color = getColor(x, y, index)
    rgba.set([color.r, color.g, color.b, 255], index * 4)
  }
  return rgba
}

function prepareAllParts(colors, cache = new Map(), getColor) {
  return Object.fromEntries(REQUIRED_PART_IDS.map((templateId) => [
    templateId,
    preparePartPixels(
      createRgba(templateId, colors, getColor),
      colors,
      templateId,
      cache,
    ),
  ]))
}

test('required parts use the fixed front, back, sleeves order', () => {
  assert.deepEqual(REQUIRED_PART_IDS, [
    'dress-front',
    'dress-back',
    'dress-sleeves',
  ])
})

test('prepares every template at its native size without limiting to fifteen colors', () => {
  const colors = sourcePalette()
  const cache = new Map()
  const parts = prepareAllParts(colors, cache)

  assert.equal(parts['dress-front'].matchedPixels.length, 32 * 41)
  assert.equal(parts['dress-back'].matchedPixels.length, 32 * 41)
  assert.equal(parts['dress-sleeves'].matchedPixels.length, 30 * 30)
  for (const templateId of REQUIRED_PART_IDS) {
    const part = parts[templateId]
    const drawableColors = new Set(
      part.matchedPixels.filter((pixel) => !pixel.masked).map((pixel) => pixel.hex),
    )
    assert.ok(drawableColors.size > MAX_COLORS)
    assert.ok(part.matchedPixels.every((pixel, index) => {
      const x = index % part.width
      const y = Math.floor(index / part.width)
      return pixel.x === x && pixel.y === y && typeof pixel.masked === 'boolean'
    }))
  }
})

test('three preparations can share one RGB match cache', () => {
  const colors = sourcePalette(3)
  const cache = new Map()
  prepareAllParts(colors, cache, () => colors[0])
  assert.equal(cache.size, 1)
  assert.throws(
    () => preparePartPixels(createRgba('dress-front', sourcePalette(2)), sourcePalette(2), 'dress-front', cache),
    /different matching palette/,
  )
})

test('masked placeholder colors never enter the shared palette', () => {
  const colors = preparePalette([
    { hex: '#0000ff', r: 0, g: 0, b: 255, HUE: 20, VIVIDNESS: 15, BRIGHTNESS: 15 },
    { hex: '#ff0000', r: 255, g: 0, b: 0, HUE: 1, VIVIDNESS: 15, BRIGHTNESS: 15 },
  ])
  const parts = prepareAllParts(colors, new Map(), (x, y, index) => {
    void index
    return x === 0 && y === 0 ? colors[0] : colors[1]
  })
  const palette = buildSharedPalette(parts)
  assert.deepEqual(palette.map((color) => color.hex), ['#ff0000'])
})

test('finalizes all parts with one deterministic shared palette', () => {
  const colors = sourcePalette()
  const parts = prepareAllParts(colors)
  const first = finalizeSharedDesign(parts)
  const reversedObject = Object.fromEntries([...REQUIRED_PART_IDS].reverse().map(
    (templateId) => [templateId, parts[templateId]],
  ))
  const second = finalizeSharedDesign(reversedObject)

  assert.ok(first.sharedPalette.length <= MAX_COLORS)
  assert.deepEqual(
    first.sharedPalette.map((color) => color.hex),
    second.sharedPalette.map((color) => color.hex),
  )
  const allowed = new Set(first.sharedPalette.map((color) => color.hex))
  const used = new Set()
  for (const templateId of REQUIRED_PART_IDS) {
    const prepared = parts[templateId]
    const finalized = first.parts[templateId]
    assert.equal(finalized.matchedPixels, prepared.matchedPixels)
    assert.equal(finalized.finalPixels.length, prepared.matchedPixels.length)
    finalized.finalPixels.forEach((pixel, index) => {
      const before = prepared.matchedPixels[index]
      assert.equal(pixel.x, before.x)
      assert.equal(pixel.y, before.y)
      assert.equal(pixel.masked, before.masked)
      if (!pixel.masked) {
        assert.ok(allowed.has(pixel.hex))
        used.add(pixel.hex)
      }
    })
  }
  assert.ok(used.size <= MAX_COLORS)
})

test('stable HEX tie-break makes repeated shared palette selection deterministic', () => {
  const colors = preparePalette([
    { hex: '#0000ff', r: 0, g: 0, b: 255, HUE: 20, VIVIDNESS: 15, BRIGHTNESS: 15 },
    { hex: '#ff0000', r: 255, g: 0, b: 0, HUE: 1, VIVIDNESS: 15, BRIGHTNESS: 15 },
  ])
  const parts = prepareAllParts(colors)
  const expected = buildSharedPalette(parts).map((color) => color.hex)
  for (let index = 0; index < 5; index += 1) {
    assert.deepEqual(buildSharedPalette(parts).map((color) => color.hex), expected)
  }
})

test('remapping preserves masked pixel objects and array order', () => {
  const colors = sourcePalette(20)
  const prepared = preparePartPixels(
    createRgba('dress-sleeves', colors),
    colors,
    'dress-sleeves',
  )
  const remapped = remapPartToSharedPalette(prepared, colors.slice(0, 4))

  assert.equal(remapped.length, prepared.matchedPixels.length)
  remapped.forEach((pixel, index) => {
    const original = prepared.matchedPixels[index]
    assert.equal(pixel.x, original.x)
    assert.equal(pixel.y, original.y)
    assert.equal(pixel.masked, original.masked)
    if (pixel.masked) assert.equal(pixel, original)
  })
})

test('finalize rejects missing, invalid, incomplete, and non-drawable parts', () => {
  const colors = sourcePalette(4)
  const parts = prepareAllParts(colors)

  const missing = { ...parts }
  delete missing['dress-back']
  assert.throws(() => finalizeSharedDesign(missing), /dress-back/)

  const invalidTemplate = {
    ...parts,
    'dress-front': { ...parts['dress-front'], templateId: 'dress-back' },
  }
  assert.throws(() => finalizeSharedDesign(invalidTemplate), /dress-front/)

  const wrongDimensions = {
    ...parts,
    'dress-front': { ...parts['dress-front'], width: 30 },
  }
  assert.throws(() => finalizeSharedDesign(wrongDimensions), /32 × 41/)

  const incomplete = {
    ...parts,
    'dress-sleeves': {
      ...parts['dress-sleeves'],
      matchedPixels: parts['dress-sleeves'].matchedPixels.slice(1),
    },
  }
  assert.throws(() => finalizeSharedDesign(incomplete), /complete matched pixel grid/)

  const nonDrawable = Object.fromEntries(REQUIRED_PART_IDS.map((templateId) => [
    templateId,
    {
      ...parts[templateId],
      matchedPixels: parts[templateId].matchedPixels.map((pixel) => ({ ...pixel, masked: true })),
    },
  ]))
  assert.throws(() => finalizeSharedDesign(nonDrawable), /drawable pixel/)
})
