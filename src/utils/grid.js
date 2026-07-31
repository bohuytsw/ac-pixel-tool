import { DEFAULT_TEMPLATE, getTemplateDefinition } from '../constants.js'

const SHOULDER_HEIGHTS = [11, 10, 10, 9, 8, 5]
const SLEEVE_TOP_MASK_WIDTHS = [9, 7, 4, 2, 1]

function isOutsideDressShape(x, y, width) {
  const edgeDistance = Math.min(x, width - 1 - x)
  return edgeDistance < SHOULDER_HEIGHTS.length
    && y <= SHOULDER_HEIGHTS[edgeDistance]
}

function isFrontNeckPixel(x, y) {
  if (x === 14 || x === 17) return y <= 2
  if (x === 15 || x === 16) return y <= 3
  return false
}

function isBackNeckPixel(x, y) {
  if (y === 0 && x >= 13 && x <= 18) return true
  if (y === 1 && x >= 14 && x <= 17) return true
  return false
}

function isSleeveShadowPixel(x, y, width) {
  const maskedWidth = SLEEVE_TOP_MASK_WIDTHS[y]
  if (!maskedWidth) return false
  return Math.min(x, width - 1 - x) < maskedWidth
}

export function isShadowPixel(x, y, template = DEFAULT_TEMPLATE) {
  const definition = getTemplateDefinition(template)
  if (definition.id === 'dress-sleeves') {
    return isSleeveShadowPixel(x, y, definition.width)
  }
  if (isOutsideDressShape(x, y, definition.width)) return true
  return template === 'dress-back'
    ? isBackNeckPixel(x, y)
    : isFrontNeckPixel(x, y)
}
