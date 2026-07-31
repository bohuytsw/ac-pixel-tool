import {
  DEFAULT_TEMPLATE,
  getTemplateDefinition,
  MAX_COLORS,
  normalizeTemplateId,
} from '../constants.js'
import { isShadowPixel } from './grid.js'

export const PROJECT_FORMAT = 'ac-pixel-tool'
export const PROJECT_VERSION = 1

function isByte(value) {
  return Number.isInteger(value) && value >= 0 && value <= 255
}

function normalizeTemplate(template) {
  const normalizedTemplate = normalizeTemplateId(template)
  if (normalizedTemplate) return normalizedTemplate
  throw new Error(`Unsupported clothing template: ${template}`)
}

function validatePixel(pixel, index, template, width) {
  const x = index % width
  const y = Math.floor(index / width)
  if (!pixel || pixel.x !== x || pixel.y !== y) throw new Error(`Invalid pixel position at index ${index}`)
  if (!/^#[0-9a-f]{6}$/i.test(pixel.hex)) throw new Error(`Invalid HEX color at ${x}, ${y}`)
  if (![pixel.r, pixel.g, pixel.b].every(isByte)) throw new Error(`Invalid RGB color at ${x}, ${y}`)
  if (!Number.isInteger(pixel.HUE) || pixel.HUE < 1 || pixel.HUE > 30
    || !Number.isInteger(pixel.VIVIDNESS) || pixel.VIVIDNESS < 1 || pixel.VIVIDNESS > 15
    || !Number.isInteger(pixel.BRIGHTNESS) || pixel.BRIGHTNESS < 1 || pixel.BRIGHTNESS > 15) {
    throw new Error(`Missing game color parameters at ${x}, ${y}`)
  }
  if (pixel.masked !== isShadowPixel(x, y, template)) throw new Error(`Invalid mask value at ${x}, ${y}`)
}

export function createProjectFile({ pixels, sourcePreview = null, template = DEFAULT_TEMPLATE }) {
  const normalizedTemplate = normalizeTemplate(template)
  const { width, height } = getTemplateDefinition(normalizedTemplate)
  if (!Array.isArray(pixels) || pixels.length !== width * height) {
    throw new Error('A complete pixel grid is required to create a project')
  }
  pixels.forEach((pixel, index) => validatePixel(pixel, index, normalizedTemplate, width))
  return {
    format: PROJECT_FORMAT,
    version: PROJECT_VERSION,
    createdAt: new Date().toISOString(),
    template: normalizedTemplate,
    grid: { width, height },
    sourcePreview,
    pixels: pixels.map((pixel) => ({
      x: pixel.x,
      y: pixel.y,
      hex: pixel.hex,
      HUE: pixel.HUE,
      VIVIDNESS: pixel.VIVIDNESS,
      BRIGHTNESS: pixel.BRIGHTNESS,
      r: pixel.r,
      g: pixel.g,
      b: pixel.b,
      masked: pixel.masked,
    })),
  }
}

export function parseProjectFile(text) {
  let project
  try {
    project = JSON.parse(text)
  } catch {
    throw new Error('The project file is not valid JSON')
  }

  if (project?.format !== PROJECT_FORMAT || project.version !== PROJECT_VERSION) {
    throw new Error('This project format or version is not supported')
  }
  const template = normalizeTemplate(project.template)
  const { width, height } = getTemplateDefinition(template)
  if (project.grid?.width !== width || project.grid?.height !== height) {
    throw new Error(`${template} projects must use a ${width} × ${height} grid`)
  }
  if (!Array.isArray(project.pixels) || project.pixels.length !== width * height) {
    throw new Error('The project does not contain a complete pixel grid')
  }
  project.pixels.forEach((pixel, index) => validatePixel(pixel, index, template, width))

  const drawableColors = new Set(
    project.pixels.filter((pixel) => !pixel.masked).map((pixel) => pixel.hex.toLowerCase()),
  )
  if (drawableColors.size > MAX_COLORS) throw new Error(`Projects cannot contain more than ${MAX_COLORS} colors`)

  const sourcePreview = typeof project.sourcePreview === 'string'
    && project.sourcePreview.startsWith('data:image/')
    && project.sourcePreview.length <= 1_000_000
    ? project.sourcePreview
    : null

  return {
    template,
    sourcePreview,
    pixels: project.pixels.map((pixel) => ({ ...pixel, hex: pixel.hex.toUpperCase() })),
  }
}

export function validateProjectPalette(pixels, paletteByHex) {
  for (const pixel of pixels) {
    const canonical = paletteByHex.get(pixel.hex)
    if (!canonical
      || canonical.r !== pixel.r || canonical.g !== pixel.g || canonical.b !== pixel.b
      || canonical.HUE !== pixel.HUE
      || canonical.VIVIDNESS !== pixel.VIVIDNESS
      || canonical.BRIGHTNESS !== pixel.BRIGHTNESS) {
      throw new Error(`Project color ${pixel.hex} does not match the game palette`)
    }
  }
  return true
}
