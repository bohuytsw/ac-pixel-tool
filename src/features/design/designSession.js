import { getTemplateDefinition, REQUIRED_PART_IDS } from '../../constants.js'

export const DESIGN_SESSION_ACTIONS = Object.freeze({
  PART_FIELD_UPDATED: 'PART_FIELD_UPDATED',
  PART_CROP_CHANGED: 'PART_CROP_CHANGED',
  SHARED_PRIMARY_SELECTION_CHANGED: 'SHARED_PRIMARY_SELECTION_CHANGED',
  SHARED_PRIMARY_CROP_SET: 'SHARED_PRIMARY_CROP_SET',
  PART_PREPARED: 'PART_PREPARED',
  SHARED_DESIGN_FINALIZED: 'SHARED_DESIGN_FINALIZED',
  PART_PIXELS_UPDATED: 'PART_PIXELS_UPDATED',
  PART_PIXELS_COMMITTED: 'PART_PIXELS_COMMITTED',
  PART_UNDO: 'PART_UNDO',
  PART_REDO: 'PART_REDO',
  SOURCE_IMAGE_REPLACED: 'SOURCE_IMAGE_REPLACED',
  SINGLE_PROJECT_IMPORTED: 'SINGLE_PROJECT_IMPORTED',
  DESIGN_SESSION_RESET: 'DESIGN_SESSION_RESET',
})

export function createEmptyPartState(templateId) {
  const { width, height } = getTemplateDefinition(templateId)
  return {
    templateId,
    width,
    height,
    mainSelection: null,
    croppedImage: null,
    cropMeta: null,
    adjustBox: null,
    sourcePreviewImage: null,
    matchedPixels: null,
    finalPixels: null,
    finalPreviewImage: null,
    selectedPixel: null,
    undoStack: [],
    redoStack: [],
  }
}

export function createInitialDesignState() {
  return {
    sharedPalette: [],
    partsById: Object.fromEntries(
      REQUIRED_PART_IDS.map((templateId) => [templateId, createEmptyPartState(templateId)]),
    ),
  }
}

function hasPart(state, partId) {
  return REQUIRED_PART_IDS.includes(partId) && Boolean(state.partsById[partId])
}

function clearFinalResult(part) {
  return {
    ...part,
    finalPixels: null,
    finalPreviewImage: null,
    selectedPixel: null,
    undoStack: [],
    redoStack: [],
  }
}

function invalidateSharedResult(state, partId, partUpdates) {
  if (!hasPart(state, partId)) return state

  return {
    sharedPalette: [],
    partsById: Object.fromEntries(REQUIRED_PART_IDS.map((templateId) => {
      const part = state.partsById[templateId]
      return [templateId, clearFinalResult(
        templateId === partId ? { ...part, ...partUpdates } : part,
      )]
    })),
  }
}

function invalidateAllPreparedResults(state, updatePartState) {
  return {
    sharedPalette: [],
    partsById: Object.fromEntries(REQUIRED_PART_IDS.map((partId) => {
      const part = state.partsById[partId]
      return [partId, clearFinalResult({
        ...part,
        ...updatePartState(partId),
        matchedPixels: null,
      })]
    })),
  }
}

function updatePart(state, partId, update) {
  if (!hasPart(state, partId)) return state
  const currentPart = state.partsById[partId]
  const nextPart = update(currentPart)
  if (nextPart === currentPart) return state
  return {
    ...state,
    partsById: {
      ...state.partsById,
      [partId]: nextPart,
    },
  }
}

function hasPayloadField(payload, field) {
  return Object.prototype.hasOwnProperty.call(payload, field)
}

export function designSessionReducer(state, action) {
  const payload = action?.payload || {}

  switch (action?.type) {
    case DESIGN_SESSION_ACTIONS.PART_FIELD_UPDATED:
      return updatePart(state, payload.partId, (part) => ({
        ...part,
        [payload.field]: payload.value,
      }))

    case DESIGN_SESSION_ACTIONS.PART_CROP_CHANGED:
      return invalidateSharedResult(state, payload.partId, {
        [payload.field]: payload.value,
        matchedPixels: null,
      })

    case DESIGN_SESSION_ACTIONS.SHARED_PRIMARY_SELECTION_CHANGED:
      return invalidateAllPreparedResults(state, () => ({
        mainSelection: payload.mainSelection,
      }))

    case DESIGN_SESSION_ACTIONS.SHARED_PRIMARY_CROP_SET:
      return invalidateAllPreparedResults(state, (partId) => ({
        mainSelection: payload.mainSelection,
        croppedImage: payload.croppedImage,
        cropMeta: payload.cropMeta,
        adjustBox: payload.parts[partId].adjustBox,
        sourcePreviewImage: payload.parts[partId].sourcePreviewImage,
      }))

    case DESIGN_SESSION_ACTIONS.PART_PREPARED:
      return invalidateSharedResult(state, payload.partId, {
        matchedPixels: payload.matchedPixels,
        selectedPixel: null,
      })

    case DESIGN_SESSION_ACTIONS.SHARED_DESIGN_FINALIZED:
      return {
        sharedPalette: payload.sharedPalette,
        partsById: Object.fromEntries(REQUIRED_PART_IDS.map((partId) => {
          const part = state.partsById[partId]
          const result = payload.parts[partId]
          return [partId, {
            ...part,
            matchedPixels: result.matchedPixels,
            finalPixels: result.finalPixels,
            finalPreviewImage: result.finalPreviewImage,
            selectedPixel: null,
            undoStack: [],
            redoStack: [],
          }]
        })),
      }

    case DESIGN_SESSION_ACTIONS.PART_PIXELS_UPDATED:
      return updatePart(state, payload.partId, (part) => ({
        ...part,
        finalPixels: payload.finalPixels,
        finalPreviewImage: payload.finalPreviewImage,
        selectedPixel: payload.selectedPixel,
      }))

    case DESIGN_SESSION_ACTIONS.PART_PIXELS_COMMITTED:
      return updatePart(state, payload.partId, (part) => ({
        ...part,
        finalPixels: hasPayloadField(payload, 'finalPixels')
          ? payload.finalPixels
          : part.finalPixels,
        finalPreviewImage: hasPayloadField(payload, 'finalPreviewImage')
          ? payload.finalPreviewImage
          : part.finalPreviewImage,
        selectedPixel: hasPayloadField(payload, 'selectedPixel')
          ? payload.selectedPixel
          : part.selectedPixel,
        undoStack: [...part.undoStack.slice(-99), payload.previousPixels],
        redoStack: [],
      }))

    case DESIGN_SESSION_ACTIONS.PART_UNDO:
      return updatePart(state, payload.partId, (part) => {
        if (part.undoStack.length === 0 || !part.finalPixels) return part
        const previous = part.undoStack.at(-1)
        if (payload.expectedPixels && payload.expectedPixels !== previous) return part
        return {
          ...part,
          undoStack: part.undoStack.slice(0, -1),
          redoStack: [part.finalPixels, ...part.redoStack].slice(0, 100),
          finalPixels: previous,
          finalPreviewImage: payload.finalPreviewImage,
          selectedPixel: null,
        }
      })

    case DESIGN_SESSION_ACTIONS.PART_REDO:
      return updatePart(state, payload.partId, (part) => {
        if (part.redoStack.length === 0 || !part.finalPixels) return part
        const next = part.redoStack[0]
        if (payload.expectedPixels && payload.expectedPixels !== next) return part
        return {
          ...part,
          redoStack: part.redoStack.slice(1),
          undoStack: [...part.undoStack.slice(-99), part.finalPixels],
          finalPixels: next,
          finalPreviewImage: payload.finalPreviewImage,
          selectedPixel: null,
        }
      })

    case DESIGN_SESSION_ACTIONS.SOURCE_IMAGE_REPLACED:
    case DESIGN_SESSION_ACTIONS.DESIGN_SESSION_RESET:
      return createInitialDesignState()

    case DESIGN_SESSION_ACTIONS.SINGLE_PROJECT_IMPORTED: {
      const importedState = createInitialDesignState()
      if (!hasPart(importedState, payload.partId)) return state
      return {
        sharedPalette: payload.sharedPalette,
        partsById: {
          ...importedState.partsById,
          [payload.partId]: {
            ...importedState.partsById[payload.partId],
            sourcePreviewImage: payload.sourcePreviewImage,
            finalPixels: payload.finalPixels,
            finalPreviewImage: payload.finalPreviewImage,
          },
        },
      }
    }

    default:
      return state
  }
}
