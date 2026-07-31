export const GRID_WIDTH = 32
export const GRID_HEIGHT = 41
export const MAX_COLORS = 15
export const DEFAULT_TEMPLATE = 'dress-front'
export const REQUIRED_PART_IDS = [
  'dress-front',
  'dress-back',
  'dress-sleeves',
]

export const TEMPLATE_OPTIONS = [
  { id: 'dress-front', label: 'Dress — Front', width: 32, height: 41 },
  { id: 'dress-back', label: 'Dress — Back', width: 32, height: 41 },
  { id: 'dress-sleeves', label: 'Dress — Sleeves', width: 30, height: 30 },
]

export function normalizeTemplateId(template) {
  if (template === 'pro-shirt') return DEFAULT_TEMPLATE
  return TEMPLATE_OPTIONS.some((option) => option.id === template)
    ? template
    : null
}

export function getTemplateDefinition(template = DEFAULT_TEMPLATE) {
  const normalizedTemplate = normalizeTemplateId(template)
  const definition = TEMPLATE_OPTIONS.find((option) => option.id === normalizedTemplate)
  if (!definition) throw new Error(`Unsupported clothing template: ${template}`)
  return definition
}

export const CONTRAST_COLORS = [
  '#ff0000', '#ff7f00', '#ffff00', '#7fff00', '#00aa00',
  '#1ed1f9', '#3985f7', '#4242f0', '#8000ff', '#ff59a9',
  '#f4d4b8', '#8b5a2b', '#ffffff', '#888888', '#000000',
]
