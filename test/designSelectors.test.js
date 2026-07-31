import test from 'node:test'
import assert from 'node:assert/strict'
import { CONTRAST_COLORS, REQUIRED_PART_IDS } from '../src/constants.js'
import { createInitialDesignState } from '../src/features/design/designSession.js'
import {
  selectActivePart,
  selectAllPartsFinalized,
  selectAllPartsPrepared,
  selectContrastColorMap,
  selectHasAnyFinalPart,
  selectSharedPaletteWithUsage,
} from '../src/features/design/designSelectors.js'

function preparedState() {
  const state = createInitialDesignState()
  return {
    ...state,
    partsById: Object.fromEntries(REQUIRED_PART_IDS.map((partId) => [
      partId,
      { ...state.partsById[partId], matchedPixels: [{ hex: '#111111' }] },
    ])),
  }
}

test('prepared and finalized selectors reflect all three required parts', () => {
  const prepared = preparedState()
  assert.equal(selectAllPartsPrepared(prepared), true)
  assert.equal(selectAllPartsFinalized(prepared), false)
  assert.equal(selectHasAnyFinalPart(prepared), false)

  const missingBack = {
    ...prepared,
    partsById: {
      ...prepared.partsById,
      'dress-back': { ...prepared.partsById['dress-back'], matchedPixels: null },
    },
  }
  assert.equal(selectAllPartsPrepared(missingBack), false)

  const finalized = {
    ...prepared,
    partsById: Object.fromEntries(REQUIRED_PART_IDS.map((partId) => [
      partId,
      { ...prepared.partsById[partId], finalPixels: [{ hex: '#111111', masked: false }] },
    ])),
  }
  assert.equal(selectAllPartsFinalized(finalized), true)
  assert.equal(selectHasAnyFinalPart(finalized), true)
})

test('active part selector returns the requested template part', () => {
  const state = createInitialDesignState()
  assert.equal(selectActivePart(state, 'dress-back'), state.partsById['dress-back'])
  assert.equal(selectActivePart(state, 'missing-template'), null)
})

test('shared palette usage combines all parts and excludes masked pixels', () => {
  const state = createInitialDesignState()
  const sharedPalette = [
    { hex: '#111111', HUE: 1 },
    { hex: '#222222', HUE: 2 },
    { hex: '#333333', HUE: 3 },
  ]
  const next = {
    sharedPalette,
    partsById: {
      ...state.partsById,
      'dress-front': {
        ...state.partsById['dress-front'],
        finalPixels: [
          { hex: '#111111', masked: false },
          { hex: '#111111', masked: true },
          { hex: '#222222', masked: false },
        ],
      },
      'dress-back': {
        ...state.partsById['dress-back'],
        finalPixels: [
          { hex: '#111111', masked: false },
          { hex: '#222222', masked: true },
        ],
      },
      'dress-sleeves': {
        ...state.partsById['dress-sleeves'],
        finalPixels: [{ hex: '#222222', masked: false }],
      },
    },
  }

  assert.deepEqual(selectSharedPaletteWithUsage(next), [
    { ...sharedPalette[0], count: 2 },
    { ...sharedPalette[1], count: 2 },
    { ...sharedPalette[2], count: 0 },
  ])
  assert.equal(sharedPalette[0].count, undefined)
})

test('contrast color map keeps the current ordered fallback behavior', () => {
  const palette = Array.from({ length: CONTRAST_COLORS.length + 2 }, (_, index) => ({
    hex: `color-${index}`,
  }))
  const map = selectContrastColorMap(palette)

  assert.equal(map['color-0'], CONTRAST_COLORS[0])
  assert.equal(
    map[`color-${CONTRAST_COLORS.length - 1}`],
    CONTRAST_COLORS.at(-1),
  )
  assert.equal(map[`color-${CONTRAST_COLORS.length + 1}`], CONTRAST_COLORS.at(-1))
})
