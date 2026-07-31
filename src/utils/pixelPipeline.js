import {
  DEFAULT_TEMPLATE,
  getTemplateDefinition,
  REQUIRED_PART_IDS,
} from '../constants.js'
import { applyColor, findNearestColor, limitPalette, remapPixels } from './colors.js'
import { isShadowPixel } from './grid.js'

const cachePalettes = new WeakMap()

function validateMatchCache(matchCache, matchingPalette) {
  if (!(matchCache instanceof Map)) {
    throw new TypeError('The color match cache must be a Map')
  }
  const cachedPalette = cachePalettes.get(matchCache)
  if (cachedPalette && cachedPalette !== matchingPalette) {
    throw new Error('A color match cache cannot be reused with a different matching palette')
  }
  if (!cachedPalette) cachePalettes.set(matchCache, matchingPalette)
}

function validatePreparedPart(part, expectedTemplateId) {
  if (!REQUIRED_PART_IDS.includes(expectedTemplateId)) {
    throw new Error(`Invalid prepared template ID: ${expectedTemplateId}`)
  }
  if (!part || part.templateId !== expectedTemplateId) {
    throw new Error(`Missing or invalid prepared part: ${expectedTemplateId}`)
  }
  const { width, height } = getTemplateDefinition(expectedTemplateId)
  if (part.width !== width || part.height !== height) {
    throw new Error(`${expectedTemplateId} must use a ${width} × ${height} grid`)
  }
  if (!Array.isArray(part.matchedPixels) || part.matchedPixels.length !== width * height) {
    throw new Error(`${expectedTemplateId} does not contain a complete matched pixel grid`)
  }
  part.matchedPixels.forEach((pixel, index) => {
    const x = index % width
    const y = Math.floor(index / width)
    if (!pixel || pixel.x !== x || pixel.y !== y) {
      throw new Error(`Invalid pixel position in ${expectedTemplateId} at index ${index}`)
    }
    if (pixel.masked !== isShadowPixel(x, y, expectedTemplateId)) {
      throw new Error(`Invalid mask in ${expectedTemplateId} at ${x}, ${y}`)
    }
  })
  return part
}

export function preparePartPixels(
  rgba,
  matchingPalette,
  templateId = DEFAULT_TEMPLATE,
  matchCache = new Map(),
) {
  const { width, height } = getTemplateDefinition(templateId)
  const expectedLength = width * height * 4
  if (rgba.length !== expectedLength) {
    throw new RangeError(`Expected ${expectedLength} RGBA values, received ${rgba.length}`)
  }
  if (matchingPalette.length === 0) {
    throw new RangeError('The target palette cannot be empty')
  }
  validateMatchCache(matchCache, matchingPalette)

  const matchedPixels = []

  for (let offset = 0; offset < rgba.length; offset += 4) {
    const index = offset / 4
    const x = index % width
    const y = Math.floor(index / width)
    const masked = isShadowPixel(x, y, templateId)
    const matched = masked
      ? matchingPalette[0]
      : findNearestColor(
        rgba[offset],
        rgba[offset + 1],
        rgba[offset + 2],
        matchingPalette,
        matchCache,
      )

    matchedPixels.push(applyColor({ x, y, masked }, matched))
  }

  return {
    templateId,
    width,
    height,
    matchedPixels,
  }
}

export function buildSharedPalette(preparedParts) {
  const drawablePixels = []
  for (const templateId of REQUIRED_PART_IDS) {
    const part = validatePreparedPart(preparedParts?.[templateId], templateId)
    drawablePixels.push(...part.matchedPixels.filter((pixel) => !pixel.masked))
  }
  if (drawablePixels.length === 0) {
    throw new Error('At least one drawable pixel is required to build a shared palette')
  }
  return limitPalette(drawablePixels)
}

export function remapPartToSharedPalette(preparedPart, sharedPalette) {
  const part = validatePreparedPart(preparedPart, preparedPart?.templateId)
  if (!Array.isArray(sharedPalette) || sharedPalette.length === 0) {
    throw new Error('A shared palette is required to remap a prepared part')
  }
  const drawablePixels = part.matchedPixels.filter((pixel) => !pixel.masked)
  const remappedDrawablePixels = remapPixels(drawablePixels, sharedPalette)
  let drawableIndex = 0
  return part.matchedPixels.map((pixel) => {
    if (pixel.masked) return pixel
    const remapped = remappedDrawablePixels[drawableIndex]
    drawableIndex += 1
    return remapped
  })
}

export function finalizeSharedDesign(preparedParts) {
  const hasDrawablePixel = REQUIRED_PART_IDS.some((templateId) =>
    preparedParts?.[templateId]?.matchedPixels?.some((pixel) => !pixel.masked))
  if (!hasDrawablePixel) {
    throw new Error('At least one drawable pixel is required to finalize a shared design')
  }
  for (const templateId of REQUIRED_PART_IDS) {
    validatePreparedPart(preparedParts?.[templateId], templateId)
  }
  const sharedPalette = buildSharedPalette(preparedParts)
  const parts = Object.fromEntries(REQUIRED_PART_IDS.map((templateId) => {
    const preparedPart = preparedParts[templateId]
    return [templateId, {
      matchedPixels: preparedPart.matchedPixels,
      finalPixels: remapPartToSharedPalette(preparedPart, sharedPalette),
    }]
  }))
  return { sharedPalette, parts }
}

export function quantizeRgbaPixels(
  rgba,
  matchingPalette,
  template = DEFAULT_TEMPLATE,
  matchCache = new Map(),
) {
  const preparedPart = preparePartPixels(rgba, matchingPalette, template, matchCache)
  const drawablePixels = preparedPart.matchedPixels.filter((pixel) => !pixel.masked)
  const palette = limitPalette(drawablePixels)
  const pixels = remapPartToSharedPalette(preparedPart, palette)
  return { pixels, palette }
}
