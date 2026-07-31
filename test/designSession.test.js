import test from 'node:test'
import assert from 'node:assert/strict'
import { REQUIRED_PART_IDS } from '../src/constants.js'
import {
  createInitialDesignState,
  DESIGN_SESSION_ACTIONS,
  designSessionReducer,
} from '../src/features/design/designSession.js'

const FRONT = 'dress-front'
const BACK = 'dress-back'
const SLEEVES = 'dress-sleeves'

function pixels(hex) {
  return [{ x: 0, y: 0, hex, masked: false }]
}

function withPreparedAndFinalParts() {
  const state = createInitialDesignState()
  return {
    sharedPalette: [{ hex: '#111111' }],
    partsById: Object.fromEntries(REQUIRED_PART_IDS.map((partId, index) => [
      partId,
      {
        ...state.partsById[partId],
        mainSelection: { x: index, y: index, width: 10, height: 10 },
        cropMeta: { x: index, y: index, width: 10, height: 10 },
        matchedPixels: pixels(`#${index + 1}${index + 1}${index + 1}${index + 1}${index + 1}${index + 1}`),
        finalPixels: pixels('#111111'),
        finalPreviewImage: `preview-${partId}`,
        selectedPixel: { x: 0, y: 0 },
        undoStack: [pixels('#222222')],
        redoStack: [pixels('#333333')],
      },
    ])),
  }
}

test('initial design session contains all three parts and their native state', () => {
  const state = createInitialDesignState()
  assert.deepEqual(Object.keys(state.partsById), REQUIRED_PART_IDS)
  assert.deepEqual(state.sharedPalette, [])
  assert.deepEqual(
    REQUIRED_PART_IDS.map((partId) => [
      state.partsById[partId].templateId,
      state.partsById[partId].width,
      state.partsById[partId].height,
    ]),
    [
      [FRONT, 32, 41],
      [BACK, 32, 41],
      [SLEEVES, 30, 30],
    ],
  )
})

test('front crop changes invalidate shared finals while preserving other preparations and crops', () => {
  const state = withPreparedAndFinalParts()
  const backMatched = state.partsById[BACK].matchedPixels
  const sleevesMatched = state.partsById[SLEEVES].matchedPixels
  const backCrop = state.partsById[BACK].cropMeta
  const nextSelection = { x: 5, y: 6, width: 20, height: 30 }

  const next = designSessionReducer(state, {
    type: DESIGN_SESSION_ACTIONS.PART_CROP_CHANGED,
    payload: { partId: FRONT, field: 'mainSelection', value: nextSelection },
  })

  assert.equal(next.sharedPalette.length, 0)
  assert.equal(next.partsById[FRONT].mainSelection, nextSelection)
  assert.equal(next.partsById[FRONT].matchedPixels, null)
  assert.equal(next.partsById[BACK].matchedPixels, backMatched)
  assert.equal(next.partsById[SLEEVES].matchedPixels, sleevesMatched)
  assert.equal(next.partsById[BACK].cropMeta, backCrop)
  for (const partId of REQUIRED_PART_IDS) {
    assert.equal(next.partsById[partId].finalPixels, null)
    assert.equal(next.partsById[partId].finalPreviewImage, null)
    assert.deepEqual(next.partsById[partId].undoStack, [])
    assert.deepEqual(next.partsById[partId].redoStack, [])
  }
})

test('primary selection is shared and invalidates every prepared part', () => {
  const state = withPreparedAndFinalParts()
  const mainSelection = { x: 4, y: 5, width: 60, height: 70 }
  const next = designSessionReducer(state, {
    type: DESIGN_SESSION_ACTIONS.SHARED_PRIMARY_SELECTION_CHANGED,
    payload: { mainSelection },
  })

  assert.deepEqual(next.sharedPalette, [])
  for (const partId of REQUIRED_PART_IDS) {
    assert.equal(next.partsById[partId].mainSelection, mainSelection)
    assert.equal(next.partsById[partId].matchedPixels, null)
    assert.equal(next.partsById[partId].finalPixels, null)
  }
})

test('primary crop is shared while every part keeps its own secondary crop box', () => {
  const state = withPreparedAndFinalParts()
  const mainSelection = { x: 1, y: 2, width: 80, height: 90 }
  const cropMeta = { x: 10, y: 20, width: 800, height: 900 }
  const croppedImage = 'data:image/png;base64,shared'
  const parts = Object.fromEntries(REQUIRED_PART_IDS.map((partId, index) => [
    partId,
    {
      adjustBox: { x: index, y: index, width: 20 + index, height: 30 + index },
      sourcePreviewImage: `preview-${index}`,
    },
  ]))
  const next = designSessionReducer(state, {
    type: DESIGN_SESSION_ACTIONS.SHARED_PRIMARY_CROP_SET,
    payload: { mainSelection, cropMeta, croppedImage, parts },
  })

  for (const partId of REQUIRED_PART_IDS) {
    assert.equal(next.partsById[partId].mainSelection, mainSelection)
    assert.equal(next.partsById[partId].cropMeta, cropMeta)
    assert.equal(next.partsById[partId].croppedImage, croppedImage)
    assert.equal(next.partsById[partId].adjustBox, parts[partId].adjustBox)
    assert.equal(
      next.partsById[partId].sourcePreviewImage,
      parts[partId].sourcePreviewImage,
    )
    assert.equal(next.partsById[partId].matchedPixels, null)
  }
  assert.notEqual(
    next.partsById[FRONT].adjustBox,
    next.partsById[BACK].adjustBox,
  )
})

test('preparing one part writes its match and keeps the shared result invalid', () => {
  const state = withPreparedAndFinalParts()
  const prepared = pixels('#ABCDEF')
  const backMatched = state.partsById[BACK].matchedPixels
  const next = designSessionReducer(state, {
    type: DESIGN_SESSION_ACTIONS.PART_PREPARED,
    payload: { partId: FRONT, matchedPixels: prepared },
  })

  assert.equal(next.partsById[FRONT].matchedPixels, prepared)
  assert.equal(next.partsById[BACK].matchedPixels, backMatched)
  assert.deepEqual(next.sharedPalette, [])
  assert.ok(REQUIRED_PART_IDS.every((partId) => next.partsById[partId].finalPixels === null))
})

test('shared finalization writes every result without replacing crop configuration', () => {
  const state = withPreparedAndFinalParts()
  const cropRefs = Object.fromEntries(REQUIRED_PART_IDS.map(
    (partId) => [partId, state.partsById[partId].cropMeta],
  ))
  const sharedPalette = [{ hex: '#AABBCC' }]
  const parts = Object.fromEntries(REQUIRED_PART_IDS.map((partId) => [
    partId,
    {
      matchedPixels: pixels('#ABCDEF'),
      finalPixels: pixels('#AABBCC'),
      finalPreviewImage: `final-${partId}`,
    },
  ]))
  const next = designSessionReducer(state, {
    type: DESIGN_SESSION_ACTIONS.SHARED_DESIGN_FINALIZED,
    payload: { sharedPalette, parts },
  })

  assert.equal(next.sharedPalette, sharedPalette)
  for (const partId of REQUIRED_PART_IDS) {
    assert.equal(next.partsById[partId].cropMeta, cropRefs[partId])
    assert.equal(next.partsById[partId].matchedPixels, parts[partId].matchedPixels)
    assert.equal(next.partsById[partId].finalPixels, parts[partId].finalPixels)
    assert.equal(next.partsById[partId].finalPreviewImage, parts[partId].finalPreviewImage)
  }
})

test('pixel commits target one explicit part and clear only that part redo history', () => {
  const state = withPreparedAndFinalParts()
  const backBefore = state.partsById[BACK]
  const previous = state.partsById[FRONT].finalPixels
  const updated = pixels('#445566')
  const next = designSessionReducer(state, {
    type: DESIGN_SESSION_ACTIONS.PART_PIXELS_COMMITTED,
    payload: {
      partId: FRONT,
      previousPixels: previous,
      finalPixels: updated,
      finalPreviewImage: 'updated-front',
      selectedPixel: updated[0],
    },
  })

  assert.equal(next.partsById[FRONT].finalPixels, updated)
  assert.equal(next.partsById[FRONT].undoStack.at(-1), previous)
  assert.deepEqual(next.partsById[FRONT].redoStack, [])
  assert.equal(next.partsById[BACK], backBefore)
})

test('front, back, and sleeves undo and redo histories remain independent', () => {
  let state = withPreparedAndFinalParts()
  const backBefore = state.partsById[BACK]
  const sleevesBefore = state.partsById[SLEEVES]
  const frontUndo = state.partsById[FRONT].undoStack.at(-1)

  state = designSessionReducer(state, {
    type: DESIGN_SESSION_ACTIONS.PART_UNDO,
    payload: {
      partId: FRONT,
      expectedPixels: frontUndo,
      finalPreviewImage: 'front-undo',
    },
  })
  assert.equal(state.partsById[FRONT].finalPixels, frontUndo)
  assert.equal(state.partsById[BACK], backBefore)
  assert.equal(state.partsById[SLEEVES], sleevesBefore)

  const frontRedo = state.partsById[FRONT].redoStack[0]
  state = designSessionReducer(state, {
    type: DESIGN_SESSION_ACTIONS.PART_REDO,
    payload: {
      partId: FRONT,
      expectedPixels: frontRedo,
      finalPreviewImage: 'front-redo',
    },
  })
  assert.equal(state.partsById[FRONT].finalPixels, frontRedo)
  assert.equal(state.partsById[BACK], backBefore)
  assert.equal(state.partsById[SLEEVES], sleevesBefore)
})

test('a new edit after undo clears redo only for the edited part', () => {
  let state = withPreparedAndFinalParts()
  const expectedPixels = state.partsById[FRONT].undoStack.at(-1)
  state = designSessionReducer(state, {
    type: DESIGN_SESSION_ACTIONS.PART_UNDO,
    payload: { partId: FRONT, expectedPixels, finalPreviewImage: 'undo' },
  })
  const backRedo = state.partsById[BACK].redoStack
  const previousPixels = state.partsById[FRONT].finalPixels
  state = designSessionReducer(state, {
    type: DESIGN_SESSION_ACTIONS.PART_PIXELS_COMMITTED,
    payload: {
      partId: FRONT,
      previousPixels,
      finalPixels: pixels('#FEDCBA'),
      finalPreviewImage: 'new-edit',
      selectedPixel: null,
    },
  })

  assert.deepEqual(state.partsById[FRONT].redoStack, [])
  assert.equal(state.partsById[BACK].redoStack, backRedo)
})

test('reducer updates are immutable', () => {
  const state = withPreparedAndFinalParts()
  const oldFront = state.partsById[FRONT]
  const oldBack = state.partsById[BACK]
  const next = designSessionReducer(state, {
    type: DESIGN_SESSION_ACTIONS.PART_FIELD_UPDATED,
    payload: { partId: FRONT, field: 'selectedPixel', value: { x: 1, y: 2 } },
  })

  assert.notEqual(next, state)
  assert.notEqual(next.partsById, state.partsById)
  assert.notEqual(next.partsById[FRONT], oldFront)
  assert.equal(next.partsById[BACK], oldBack)
  assert.equal(oldFront.selectedPixel.x, 0)
})
