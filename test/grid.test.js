import test from 'node:test'
import assert from 'node:assert/strict'
import { GRID_HEIGHT, GRID_WIDTH } from '../src/constants.js'
import { getTemplateDefinition } from '../src/constants.js'
import { isShadowPixel } from '../src/utils/grid.js'

for (const template of ['dress-front', 'dress-back']) {
  test(`${template} mask is horizontally symmetrical`, () => {
    for (let y = 0; y < GRID_HEIGHT; y += 1) {
      for (let x = 0; x < GRID_WIDTH; x += 1) {
        assert.equal(
          isShadowPixel(x, y, template),
          isShadowPixel(GRID_WIDTH - 1 - x, y, template),
        )
      }
    }
  })

  test(`${template} mask never marks coordinates below the shoulder area`, () => {
    for (let y = 12; y < GRID_HEIGHT; y += 1) {
      for (let x = 0; x < GRID_WIDTH; x += 1) {
        assert.equal(isShadowPixel(x, y, template), false)
      }
    }
  })
}

test('dress templates share the same outer shape', () => {
  for (let y = 0; y < GRID_HEIGHT; y += 1) {
    for (let x = 0; x < GRID_WIDTH; x += 1) {
      if (x >= 13 && x <= 18 && y <= 3) continue
      assert.equal(
        isShadowPixel(x, y, 'dress-front'),
        isShadowPixel(x, y, 'dress-back'),
      )
    }
  }
})

test('dress-back uses the shallow back neckline', () => {
  for (let x = 13; x <= 18; x += 1) {
    assert.equal(isShadowPixel(x, 0, 'dress-back'), true)
  }
  for (let x = 14; x <= 17; x += 1) {
    assert.equal(isShadowPixel(x, 1, 'dress-back'), true)
  }
  assert.equal(isShadowPixel(13, 1, 'dress-back'), false)
  assert.equal(isShadowPixel(14, 2, 'dress-back'), false)
  assert.equal(isShadowPixel(15, 3, 'dress-front'), true)
})

test('dress-sleeves uses the symmetric tapered top mask', () => {
  const { width, height } = getTemplateDefinition('dress-sleeves')
  assert.deepEqual({ width, height }, { width: 30, height: 30 })

  const maskedRanges = [
    [0, 8, 21, 29],
    [0, 6, 23, 29],
    [0, 3, 26, 29],
    [0, 1, 28, 29],
    [0, 0, 29, 29],
  ]
  for (let y = 0; y < maskedRanges.length; y += 1) {
    const [leftStart, leftEnd, rightStart, rightEnd] = maskedRanges[y]
    for (let x = 0; x < width; x += 1) {
      const expected = (x >= leftStart && x <= leftEnd)
        || (x >= rightStart && x <= rightEnd)
      assert.equal(isShadowPixel(x, y, 'dress-sleeves'), expected)
      assert.equal(
        isShadowPixel(x, y, 'dress-sleeves'),
        isShadowPixel(width - 1 - x, y, 'dress-sleeves'),
      )
    }
  }
  for (let y = 5; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      assert.equal(isShadowPixel(x, y, 'dress-sleeves'), false)
    }
  }
})
