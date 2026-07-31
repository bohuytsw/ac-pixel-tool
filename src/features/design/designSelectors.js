import { CONTRAST_COLORS, REQUIRED_PART_IDS } from '../../constants.js'

export function selectActivePart(state, templateId) {
  return state.partsById[templateId] || null
}

export function selectAllPartsPrepared(state) {
  return REQUIRED_PART_IDS.every(
    (templateId) => Boolean(state.partsById[templateId]?.matchedPixels),
  )
}

export function selectAllPartsFinalized(state) {
  return REQUIRED_PART_IDS.every(
    (templateId) => Boolean(state.partsById[templateId]?.finalPixels),
  )
}

export function selectHasAnyFinalPart(state) {
  return REQUIRED_PART_IDS.some(
    (templateId) => Boolean(state.partsById[templateId]?.finalPixels),
  )
}

export function selectSharedPaletteWithUsage(state) {
  const countByHex = new Map()
  for (const templateId of REQUIRED_PART_IDS) {
    for (const pixel of state.partsById[templateId]?.finalPixels || []) {
      if (pixel.masked) continue
      countByHex.set(pixel.hex, (countByHex.get(pixel.hex) || 0) + 1)
    }
  }

  return state.sharedPalette.map((color) => ({
    ...color,
    count: countByHex.get(color.hex) || 0,
  }))
}

export function selectContrastColorMap(palette) {
  return Object.fromEntries(palette.map((color, index) => [
    color.hex,
    CONTRAST_COLORS[index] || CONTRAST_COLORS.at(-1),
  ]))
}
