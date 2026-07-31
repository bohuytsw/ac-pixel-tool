import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import './App.css'
import {
  DEFAULT_TEMPLATE,
  getTemplateDefinition,
  REQUIRED_PART_IDS,
  TEMPLATE_OPTIONS,
} from './constants.js'
import {
  buildColorStats as getColorStats,
} from './utils/colors.js'
import { createCanvas, drawImageRegion, pixelsToDataUrl } from './utils/canvas.js'
import { loadGamePalette } from './utils/paletteLoader.js'
import { finalizeSharedDesign, preparePartPixels } from './utils/pixelPipeline.js'
import { paintPixel, replacePixelColor } from './utils/pixelEdits.js'
import { createProjectFile, parseProjectFile, validateProjectPalette } from './utils/projectFile.js'
import { createPatternCsv } from './utils/patternCsv.js'
import EditorHeader from './components/EditorHeader.jsx'
import InspectorPanel from './components/InspectorPanel.jsx'
import PartTabs from './components/PartTabs.jsx'
import StatusBanner from './components/StatusBanner.jsx'
import PreparationPage from './pages/PreparationPage.jsx'
import ReviewPage from './pages/ReviewPage.jsx'
import {
  createInitialDesignState,
  DESIGN_SESSION_ACTIONS,
  designSessionReducer,
} from './features/design/designSession.js'
import {
  selectActivePart,
  selectAllPartsFinalized,
  selectAllPartsPrepared,
  selectContrastColorMap,
  selectHasAnyFinalPart,
  selectSharedPaletteWithUsage,
} from './features/design/designSelectors.js'

// ==================================================
// App component
// ==================================================

function App() {
  // ==================================================
  // refs
  // ==================================================

  const imgRef = useRef(null)
  const cropImgRef = useRef(null)
  const adjustDragRef = useRef(null)
  const paintStrokeRef = useRef(null)
  const ignorePaintClickUntilRef = useRef(0)
  const paletteMatchCacheRef = useRef(new Map())
  const paletteMatchSourceRef = useRef(null)

  // ==================================================
  // page / upload / base image state
  // ==================================================

  const [page, setPage] = useState('preparation')
  const [imageUrl, setImageUrl] = useState(null)
  const [activeTemplate, setActiveTemplate] = useState(DEFAULT_TEMPLATE)
  const [statusMessage, setStatusMessage] = useState(null)
  const [gamePalette, setGamePalette] = useState(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [designState, dispatchDesign] = useReducer(
    designSessionReducer,
    undefined,
    createInitialDesignState,
  )
  const { partsById } = designState
  const activePart = selectActivePart(designState, activeTemplate)
  const activeTemplateDefinition = getTemplateDefinition(activeTemplate)
  const gridWidth = activeTemplateDefinition.width
  const gridHeight = activeTemplateDefinition.height
  const gridDimensions = `${gridWidth} × ${gridHeight}`

  // ==================================================
  // main selection state
  // ==================================================

  const [isSelectingMain, setIsSelectingMain] = useState(false)
  const [startPoint, setStartPoint] = useState(null)
  const [cropScale, setCropScale] = useState({x:1, y:1})

  const {
    mainSelection,
    croppedImage,
    cropMeta,
    adjustBox,
    sourcePreviewImage,
    finalPixels: pixelData,
    finalPreviewImage: finalImage,
    selectedPixel,
    undoStack,
    redoStack,
  } = activePart

  function updateActivePartField(field, value) {
    dispatchDesign({
      type: DESIGN_SESSION_ACTIONS.PART_FIELD_UPDATED,
      payload: { partId: activeTemplate, field, value },
    })
  }

  function updateActivePartCrop(field, value) {
    dispatchDesign({
      type: DESIGN_SESSION_ACTIONS.PART_CROP_CHANGED,
      payload: { partId: activeTemplate, field, value },
    })
  }

  const setMainSelection = (value) => dispatchDesign({
    type: DESIGN_SESSION_ACTIONS.SHARED_PRIMARY_SELECTION_CHANGED,
    payload: { mainSelection: value },
  })
  const setAdjustBox = (value) => updateActivePartCrop('adjustBox', value)
  const setPreviewImage = (value) => updateActivePartCrop('sourcePreviewImage', value)
  const setSelectedPixel = (value) => updateActivePartField('selectedPixel', value)

  const [highlightSameColor, setHighlightSameColor] = useState(true)

  const [activeTool, setActiveTool] = useState('inspect')
  const [selectedPaintHex, setSelectedPaintHex] = useState(null)
  const [hoveredPixel, setHoveredPixel] = useState(null)
  const [gridZoom, setGridZoom] = useState(16)

  // ==================================================
  // workspace display toggles
  // ==================================================

  const [showCrossGuide, setShowCrossGuide] = useState(true)
  const [showShadowMask, setShowShadowMask] = useState(true)
  const [contrastMode, setContrastMode] = useState(false)

  useEffect(() => {
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl)
    }
  }, [imageUrl])

  useEffect(() => {
    const image = cropImgRef.current
    if (!image || !cropMeta) return undefined

    const updateScale = () => {
      const { width, height } = image.getBoundingClientRect()
      if (width <= 0 || height <= 0 || cropMeta.width <= 0 || cropMeta.height <= 0) return

      setCropScale({
        x: width / cropMeta.width,
        y: height / cropMeta.height,
      })
    }

    updateScale()
    image.addEventListener('load', updateScale)
    const observer = new ResizeObserver(updateScale)
    observer.observe(image)
    return () => {
      image.removeEventListener('load', updateScale)
      observer.disconnect()
    }
  }, [activeTemplate, croppedImage, cropMeta])

  // ==================================================
  // upload / selection handlers
  // ==================================================

  function handleImageUpload(event) {
    const file = event.target.files[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setStatusMessage({ type: 'error', text: 'Please choose a valid image file.' })
      event.target.value = ''
      return
    }

    const url = URL.createObjectURL(file)

    setImageUrl(url)
    dispatchDesign({ type: DESIGN_SESSION_ACTIONS.SOURCE_IMAGE_REPLACED })
    setActiveTemplate(DEFAULT_TEMPLATE)
    setIsSelectingMain(false)
    setStartPoint(null)
    setCropScale({ x: 1, y: 1 })
    setSelectedPaintHex(null)
    setStatusMessage(null)
  }

  function selectPart(nextTemplate) {
    setActiveTemplate(nextTemplate)
    setIsSelectingMain(false)
    setStartPoint(null)
    setCropScale({ x: 1, y: 1 })
    setHoveredPixel(null)
  }

  function handleTemplateChange(event) {
    selectPart(event.target.value)
  }

  function getRelativePoint(event) {
    if (!imgRef.current) return null

    const rect = imgRef.current.getBoundingClientRect()

    let x = event.clientX - rect.left
    let y = event.clientY - rect.top

    x = Math.max(0, Math.min(x, rect.width))
    y = Math.max(0, Math.min(y, rect.height))

    return { x, y }
  }

  function handleSelectionPointerDown(event) {
    if (!imageUrl || !event.isPrimary) return

    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)

    const point = getRelativePoint(event)
    if (!point) return

    setStartPoint(point)
    setMainSelection({
      x: point.x,
      y: point.y,
      width: 0,
      height: 0,
    })
    setIsSelectingMain(true)
  }

  function handleSelectionPointerMove(event) {
    if (!event.isPrimary || !isSelectingMain || !startPoint) return

    const currentPoint = getRelativePoint(event)
    if (!currentPoint) return

    const x = Math.min(startPoint.x, currentPoint.x)
    const y = Math.min(startPoint.y, currentPoint.y)
    const width = Math.abs(currentPoint.x - startPoint.x)
    const height = Math.abs(currentPoint.y - startPoint.y)

    setMainSelection({
      x,
      y,
      width,
      height,
    })
  }

  function handleSelectionPointerEnd(event) {
    if (!event.isPrimary) return
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    setIsSelectingMain(false)
    setStartPoint(null)
  }

  // ==================================================
  // crop / preview / pixel generation helpers
  // ==================================================

  function getSourceRectFromCropArea(area, metaOverride = null) {
    const meta = metaOverride || cropMeta
    if (!meta || !imgRef.current) return null

    return {
      sourceX: (meta.x + area.x),
      sourceY: (meta.y + area.y),
      sourceWidth: area.width,
      sourceHeight: area.height
    }
  }

  function createPreviewFromCrop(area, metaOverride = null) {
    const sourceRect = getSourceRectFromCropArea(area, metaOverride)
    if (!sourceRect || !imgRef.current) return null

    const previewCanvas = drawImageRegion(imgRef.current, sourceRect,
     { targetWidth: sourceRect.sourceWidth, targetHeight: sourceRect.sourceHeight, smoothing: true, background: null})
    return previewCanvas.toDataURL('image/png')
  }

  function updatePreviewFromCrop(area, metaOverride = null) {
    const preview = createPreviewFromCrop(area, metaOverride)
    if (preview) setPreviewImage(preview)
  }

  function prepareArea(area, matchingPalette, matchCache) {
    const sourceRect = getSourceRectFromCropArea(area)
    if (!sourceRect || !imgRef.current) return null

    const pixelCanvas = createCanvas(gridWidth, gridHeight)
    const pixelCtx = pixelCanvas.getContext('2d', {willReadFrequently: true,})
    if(!pixelCtx) {return null}

    pixelCtx.imageSmoothingEnabled = true 
    pixelCtx.imageSmoothingQuality = 'medium'

    pixelCtx.drawImage(imgRef.current,
      sourceRect.sourceX, sourceRect.sourceY,sourceRect.sourceWidth,sourceRect.sourceHeight,
      0, 0, gridWidth, gridHeight
    )
    const imageData = pixelCtx.getImageData(0, 0, gridWidth, gridHeight)
    return preparePartPixels(
      imageData.data,
      matchingPalette,
      activeTemplate,
      matchCache,
    )
  }

  function getDefaultAdjustBox(meta, templateId) {
    const cropWidth = meta.width
    const cropHeight = meta.height
    const template = getTemplateDefinition(templateId)
    const ratio = template.width / template.height

    let width = cropWidth * 0.32
    let height = width / ratio

    if (height > cropHeight) {
      height = cropHeight * 0.8
      width = height * ratio
    }

    const x = (cropWidth - width) / 2
    const y = (cropHeight - height) / 2

    return { x, y, width, height }
  }

  function createDefaultAdjustBoxForCrop(metaOverride = null, templateOverride = activeTemplate) {
    const meta = metaOverride || cropMeta
    if (!meta) return

    const newBox = getDefaultAdjustBox(meta, templateOverride)
    setAdjustBox(newBox)
    updatePreviewFromCrop(newBox, meta)
  }

  function cropImage() {
    if (!mainSelection || !imgRef.current || mainSelection.width < 1 || mainSelection.height < 1) return

    const img = imgRef.current
    const scaleX = img.naturalWidth / img.width
    const scaleY = img.naturalHeight / img.height

    const sourceX = mainSelection.x * scaleX
    const sourceY = mainSelection.y * scaleY
    const sourceWidth = mainSelection.width * scaleX
    const sourceHeight = mainSelection.height * scaleY
    const canvas = createCanvas(
      Math.max(1, Math.round(sourceWidth)),
      Math.max(1, Math.round(sourceHeight)),
    )
    const ctx = canvas.getContext('2d')

    ctx.drawImage(
      img,
      sourceX,
      sourceY,
      sourceWidth,
      sourceHeight,
      0,
      0,
      canvas.width,
      canvas.height
    )

    const newCropMeta = {
      x: sourceX,
      y: sourceY,
      width: sourceWidth,
      height: sourceHeight,
    }

    const croppedImageUrl = canvas.toDataURL()
    const sharedCropParts = Object.fromEntries(REQUIRED_PART_IDS.map((templateId) => {
      const partAdjustBox = getDefaultAdjustBox(newCropMeta, templateId)
      return [templateId, {
        adjustBox: partAdjustBox,
        sourcePreviewImage: createPreviewFromCrop(partAdjustBox, newCropMeta),
      }]
    }))

    dispatchDesign({
      type: DESIGN_SESSION_ACTIONS.SHARED_PRIMARY_CROP_SET,
      payload: {
        mainSelection,
        croppedImage: croppedImageUrl,
        cropMeta: newCropMeta,
        parts: sharedCropParts,
      },
    })
  }

  async function prepareCurrentPart() {
    if (!adjustBox) {
      setStatusMessage({ type: 'error', text: `Create and position the ${gridWidth}:${gridHeight} crop box first.` })
      return
    }

    setIsGenerating(true)
    setStatusMessage({ type: 'info', text: 'Loading the game palette and matching colors…' })
    try {
      const loadedPalette = gamePalette ?? await loadGamePalette()
      if (!gamePalette) setGamePalette(loadedPalette)
      if (paletteMatchSourceRef.current !== loadedPalette.matching) {
        paletteMatchCacheRef.current = new Map()
        paletteMatchSourceRef.current = loadedPalette.matching
      }
      const preparedPart = prepareArea(
        adjustBox,
        loadedPalette.matching,
        paletteMatchCacheRef.current,
      )
      if (!preparedPart) throw new Error('Pixel preparation returned no result')
      dispatchDesign({
        type: DESIGN_SESSION_ACTIONS.PART_PREPARED,
        payload: {
          partId: activeTemplate,
          matchedPixels: preparedPart.matchedPixels,
        },
      })
      const label = getTemplateDefinition(activeTemplate).label
      setStatusMessage({ type: 'success', text: `${label} is prepared. Complete all three parts to generate the shared palette.` })
    } catch {
      setStatusMessage({ type: 'error', text: 'The part could not be prepared. Please try again.' })
    } finally {
      setIsGenerating(false)
    }
  }

  function generateSharedDesign() {
    try {
      const preparedParts = Object.fromEntries(REQUIRED_PART_IDS.map((templateId) => {
        const part = partsById[templateId]
        return [templateId, {
          templateId,
          width: part.width,
          height: part.height,
          matchedPixels: part.matchedPixels,
        }]
      }))
      const result = finalizeSharedDesign(preparedParts)
      const finalizedParts = Object.fromEntries(REQUIRED_PART_IDS.map((templateId) => {
        const finalPixels = result.parts[templateId].finalPixels
        return [templateId, {
          matchedPixels: result.parts[templateId].matchedPixels,
          finalPixels,
          finalPreviewImage: pixelsToDataUrl(finalPixels),
        }]
      }))
      dispatchDesign({
        type: DESIGN_SESSION_ACTIONS.SHARED_DESIGN_FINALIZED,
        payload: {
          sharedPalette: result.sharedPalette,
          parts: finalizedParts,
        },
      })
      setSelectedPaintHex(null)
      setActiveTool('inspect')
      setStatusMessage(null)
      setPage('review')
    } catch (error) {
      setStatusMessage({ type: 'error', text: error.message || 'The shared design could not be generated.' })
    }
  }

  function exportPng(scale = 1) {
    if (pixelData.length === 0) {
      setStatusMessage({ type: 'error', text: 'Generate a pixel design before exporting.' })
      return
    }
    const date = new Date().toISOString().slice(0, 10).replaceAll('-', '')
    const link = document.createElement('a')
    link.href = pixelsToDataUrl(pixelData, scale)
    link.download = `ac-pixel-design-${date}${scale > 1 ? `-${scale}x` : ''}.png`
    link.click()
    const dimensions = `${gridWidth * scale} × ${gridHeight * scale}`
    setStatusMessage({ type: 'success', text: `Exported a transparent ${dimensions} PNG.` })
  }

  function exportProject() {
    if (pixelData.length === 0) {
      setStatusMessage({ type: 'error', text: 'Generate a pixel design before saving a project.' })
      return
    }
    const project = createProjectFile({
      pixels: pixelData,
      sourcePreview: sourcePreviewImage,
      template: activeTemplate,
    })
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'ac-pixel-project.acpixel.json'
    link.click()
    URL.revokeObjectURL(url)
    setStatusMessage({ type: 'success', text: 'Project saved with pixels, palette parameters, and source preview.' })
  }

  function exportPatternCsv() {
    if (pixelData.length === 0) {
      setStatusMessage({ type: 'error', text: 'Generate a pixel design before exporting a pattern guide.' })
      return
    }
    const csv = createPatternCsv(pixelData)
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'ac-pixel-pattern.csv'
    link.click()
    URL.revokeObjectURL(url)
    setStatusMessage({ type: 'success', text: 'Exported the game palette and numbered pixel grid as CSV.' })
  }

  async function handleProjectUpload(event) {
    const file = event.target.files[0]
    if (!file) return
    if (file.size > 2_000_000) {
      setStatusMessage({ type: 'error', text: 'Project files must be smaller than 2 MB.' })
      return
    }
    try {
      const project = parseProjectFile(await file.text())
      const loadedPalette = gamePalette ?? await loadGamePalette()
      validateProjectPalette(project.pixels, loadedPalette.byHex)
      if (!gamePalette) setGamePalette(loadedPalette)
      setImageUrl(null)
      const importedPalette = getColorStats(
        project.pixels.filter((pixel) => !pixel.masked),
      )
      dispatchDesign({
        type: DESIGN_SESSION_ACTIONS.SINGLE_PROJECT_IMPORTED,
        payload: {
          partId: project.template,
          sharedPalette: importedPalette,
          sourcePreviewImage: project.sourcePreview,
          finalPixels: project.pixels,
          finalPreviewImage: pixelsToDataUrl(project.pixels),
        },
      })
      setActiveTemplate(project.template)
      setSelectedPaintHex(null)
      setStatusMessage({ type: 'success', text: 'Project loaded successfully.' })
      setPage('review')
    } catch (error) {
      setStatusMessage({ type: 'error', text: error.message || 'The project could not be loaded.' })
    }
  }

  // ==================================================
  // paint / edit helpers
  // ==================================================

  function getPaletteColorByHex(hex) {
    return gamePalette?.byHex.get(hex) || null
  }

  function handleGridPixelClick(pixel) {
    if (pixel.masked) return

    if (activeTool === 'eyedropper') {
      setSelectedPaintHex(pixel.hex)
      setSelectedPixel(pixel)
      setActiveTool('paint')
      setStatusMessage({ type: 'success', text: `${pixel.hex} selected as the paint color.` })
      return
    }

    if (activeTool !== 'paint') {
      setSelectedPixel(pixel)
      return
    }

    if (ignorePaintClickUntilRef.current > Date.now()) {
      ignorePaintClickUntilRef.current = 0
      return
    }

    if (!activePaintHex) return

    const matched = getPaletteColorByHex(activePaintHex)
    if (!matched) return

    const updatedPixels = paintPixel(pixelData, pixel.x, pixel.y, matched)
    const updatedPixel = updatedPixels.find((item) => item.x === pixel.x && item.y === pixel.y)
    commitPixelEdit(updatedPixels, updatedPixel)
  }

  function continuePaintStroke(pixel) {
    const stroke = paintStrokeRef.current
    if (!stroke
      || stroke.templateId !== activeTemplate
      || pixel.masked
      || stroke.lastKey === `${pixel.x},${pixel.y}`) return
    const matched = getPaletteColorByHex(activePaintHex)
    if (!matched) return

    stroke.lastKey = `${pixel.x},${pixel.y}`
    const updatedPixels = paintPixel(stroke.currentPixels, pixel.x, pixel.y, matched)
    if (updatedPixels === stroke.currentPixels) return
    stroke.currentPixels = updatedPixels
    stroke.changed = true
    const updatedPixel = updatedPixels.find((item) => item.x === pixel.x && item.y === pixel.y)
    dispatchDesign({
      type: DESIGN_SESSION_ACTIONS.PART_PIXELS_UPDATED,
      payload: {
        partId: stroke.templateId,
        finalPixels: updatedPixels,
        finalPreviewImage: pixelsToDataUrl(updatedPixels),
        selectedPixel: updatedPixel,
      },
    })
  }

  function startPaintStroke(event, pixel) {
    if (event.button !== 0 || activeTool !== 'paint' || pixel.masked || !activePaintHex) return
    event.preventDefault()
    paintStrokeRef.current = {
      templateId: activeTemplate,
      pointerId: event.pointerId,
      basePixels: pixelData,
      currentPixels: pixelData,
      lastKey: null,
      changed: false,
    }
    continuePaintStroke(pixel)
  }

  const finishPaintStroke = useCallback((event) => {
    const stroke = paintStrokeRef.current
    if (!stroke || (event.pointerId != null && stroke.pointerId !== event.pointerId)) return
    paintStrokeRef.current = null
    ignorePaintClickUntilRef.current = Date.now() + 250
    if (!stroke.changed) return
    dispatchDesign({
      type: DESIGN_SESSION_ACTIONS.PART_PIXELS_COMMITTED,
      payload: {
        partId: stroke.templateId,
        previousPixels: stroke.basePixels,
      },
    })
  }, [])

  useEffect(() => {
    window.addEventListener('pointerup', finishPaintStroke)
    window.addEventListener('pointercancel', finishPaintStroke)
    return () => {
      window.removeEventListener('pointerup', finishPaintStroke)
      window.removeEventListener('pointercancel', finishPaintStroke)
    }
  }, [finishPaintStroke])

  function commitPixelEdit(updatedPixels, nextSelectedPixel = null) {
    if (updatedPixels === pixelData) return
    dispatchDesign({
      type: DESIGN_SESSION_ACTIONS.PART_PIXELS_COMMITTED,
      payload: {
        partId: activeTemplate,
        previousPixels: pixelData,
        finalPixels: updatedPixels,
        finalPreviewImage: pixelsToDataUrl(updatedPixels),
        selectedPixel: nextSelectedPixel,
      },
    })
  }

  function replaceSelectedColor() {
    if (!selectedPixel || !activePaintHex) return
    const matched = getPaletteColorByHex(activePaintHex)
    if (!matched || selectedPixel.hex === matched.hex) return
    const sourceHex = selectedPixel.hex
    const updatedPixels = replacePixelColor(pixelData, sourceHex, matched)
    const nextSelectedPixel = updatedPixels.find(
      (pixel) => pixel.x === selectedPixel.x && pixel.y === selectedPixel.y,
    )
    commitPixelEdit(updatedPixels, nextSelectedPixel)
    setStatusMessage({ type: 'success', text: `Replaced every ${sourceHex} pixel with ${matched.hex}.` })
  }

  const undo = useCallback(() => {
    const part = partsById[activeTemplate]
    if (part.undoStack.length === 0 || !part.finalPixels) return
    const previous = part.undoStack.at(-1)
    dispatchDesign({
      type: DESIGN_SESSION_ACTIONS.PART_UNDO,
      payload: {
        partId: activeTemplate,
        expectedPixels: previous,
        finalPreviewImage: pixelsToDataUrl(previous),
      },
    })
  }, [activeTemplate, partsById])

  const redo = useCallback(() => {
    const part = partsById[activeTemplate]
    if (part.redoStack.length === 0 || !part.finalPixels) return
    const next = part.redoStack[0]
    dispatchDesign({
      type: DESIGN_SESSION_ACTIONS.PART_REDO,
      payload: {
        partId: activeTemplate,
        expectedPixels: next,
        finalPreviewImage: pixelsToDataUrl(next),
      },
    })
  }, [activeTemplate, partsById])

  useEffect(() => {
    function handleWorkspaceShortcut(event) {
      if (page !== 'workspace') return
      const targetName = event.target?.tagName
      if (targetName === 'INPUT' || targetName === 'SELECT' || targetName === 'TEXTAREA') return

      const key = event.key.toLowerCase()
      if (event.ctrlKey || event.metaKey) {
        if (key === 'z') {
          event.preventDefault()
          if (event.shiftKey) redo()
          else undo()
        } else if (key === 'y') {
          event.preventDefault()
          redo()
        }
        return
      }

      if (key === 'p') setActiveTool('paint')
      else if (key === 'i') setActiveTool('eyedropper')
      else if (key === 'v' || key === 'escape') setActiveTool('inspect')
    }

    window.addEventListener('keydown', handleWorkspaceShortcut)
    return () => window.removeEventListener('keydown', handleWorkspaceShortcut)
  }, [page, redo, undo])

  // ==================================================
  // adjust box controls
  // ==================================================

  function handleAdjustPointerDown(event) {
    if (!event.isPrimary || !adjustBox || !cropImgRef.current) return
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)

    const rect = cropImgRef.current.getBoundingClientRect()
    const pointerX = (event.clientX - rect.left) / cropScale.x
    const pointerY = (event.clientY - rect.top) / cropScale.y
    adjustDragRef.current = {
      pointerId: event.pointerId,
      offsetX: pointerX - adjustBox.x,
      offsetY: pointerY - adjustBox.y,
    }
  }

  function handleAdjustPointerMove(event) {
    const drag = adjustDragRef.current
    if (!drag || drag.pointerId !== event.pointerId || !adjustBox || !cropMeta) return

    const rect = cropImgRef.current.getBoundingClientRect()
    const pointerX = (event.clientX - rect.left) / cropScale.x
    const pointerY = (event.clientY - rect.top) / cropScale.y
    const updatedBox = {
      ...adjustBox,
      x: Math.max(0, Math.min(pointerX - drag.offsetX, cropMeta.width - adjustBox.width)),
      y: Math.max(0, Math.min(pointerY - drag.offsetY, cropMeta.height - adjustBox.height)),
    }

    setAdjustBox(updatedBox)
    updatePreviewFromCrop(updatedBox)
  }

  function handleAdjustPointerEnd(event) {
    if (adjustDragRef.current?.pointerId !== event.pointerId) return
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    adjustDragRef.current = null
  }

  function handleAdjustKeyDown(event) {
    const movement = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
    }[event.key]
    if (!movement) return
    event.preventDefault()
    nudgeAdjustBox(...movement)
  }

  function nudgeAdjustBox(dx, dy) {
    if (!adjustBox || !cropMeta) return
    const updatedBox = {
      ...adjustBox,
      x: Math.max(0, Math.min(adjustBox.x + dx, cropMeta.width - adjustBox.width)),
      y: Math.max(0, Math.min(adjustBox.y + dy, cropMeta.height - adjustBox.height)),
    }
    setAdjustBox(updatedBox)
    updatePreviewFromCrop(updatedBox)
  }

  function resizeAdjustBox(delta) {
    if (!adjustBox || !cropMeta) return

    const ratio = gridWidth / gridHeight
    const minWidth = 10

    let newWidth = adjustBox.width + delta
    newWidth = Math.max(minWidth, newWidth)

    let newHeight = newWidth / ratio

    if (newWidth > cropMeta.width) {
      newWidth = cropMeta.width
      newHeight = newWidth / ratio
    }

    if (newHeight > cropMeta.height) {
      newHeight = cropMeta.height
      newWidth = newHeight * ratio
    }

    const centerX = adjustBox.x + adjustBox.width / 2
    const centerY = adjustBox.y + adjustBox.height / 2

    let newX = centerX - newWidth / 2
    let newY = centerY - newHeight / 2

    newX = Math.max(0, Math.min(newX, cropMeta.width - newWidth))
    newY = Math.max(0, Math.min(newY, cropMeta.height - newHeight))

    const updatedBox = {
      x: newX,
      y: newY,
      width: newWidth,
      height: newHeight,
    }

    setAdjustBox(updatedBox)
    updatePreviewFromCrop(updatedBox)
  }

  // ==================================================
  // derived values
  // ==================================================

  const cellSize = gridZoom
  const cellGap = 1
  const step = cellSize + cellGap
  const horizontalGuideY = Math.floor(gridHeight / 2) * step

  const allPartsPrepared = selectAllPartsPrepared(designState)
  const allPartsFinalized = selectAllPartsFinalized(designState)
  const hasAnyFinalPart = selectHasAnyFinalPart(designState)
  const finalPalette = useMemo(
    () => selectSharedPaletteWithUsage(designState),
    [designState],
  )
  const partTabs = TEMPLATE_OPTIONS.map((template) => {
    const part = partsById[template.id]
    return {
      id: template.id,
      label: template.label.replace('Dress — ', ''),
      status: part.finalPixels ? 'Final' : part.matchedPixels ? 'Prepared' : 'Not prepared',
      disabled: false,
    }
  })
  const finalPartTabs = partTabs.map((tab) => ({
    ...tab,
    disabled: !partsById[tab.id].finalPixels,
  }))
  const usedColorCount = finalPalette.length

  const activePaintHex = finalPalette.some((color) => color.hex === selectedPaintHex)
    ? selectedPaintHex
    : finalPalette[0]?.hex ?? null

  const contrastColorMap = useMemo(
    () => selectContrastColorMap(finalPalette),
    [finalPalette],
  )

  if (page === 'review') {
    return (
      <ReviewPage
        activePartId={activeTemplate}
        activePaintHex={activePaintHex}
        canReview={hasAnyFinalPart}
        croppedImage={croppedImage}
        finalImage={finalImage}
        gridDimensions={gridDimensions}
        onExportPatternCsv={exportPatternCsv}
        onExportPreviewPng={() => exportPng(10)}
        onExportProject={exportProject}
        onExportRawPng={() => exportPng(1)}
        onNavigate={setPage}
        onOpenPaintMode={() => {
          setActiveTool('paint')
          setPage('workspace')
        }}
        onOpenReplaceColor={() => {
          setActiveTool('inspect')
          setStatusMessage({
            type: 'info',
            text: 'Select a source pixel, choose a paint color, then use Replace Color.',
          })
          setPage('workspace')
        }}
        onOpenWorkspace={() => setPage('workspace')}
        onPartSelect={selectPart}
        onSelectPaint={setSelectedPaintHex}
        onToggleContrast={() => setContrastMode((value) => !value)}
        onToggleHighlight={() => setHighlightSameColor((value) => !value)}
        palette={finalPalette}
        sourcePreviewImage={sourcePreviewImage}
        statusMessage={statusMessage}
        tabs={finalPartTabs}
        templateLabel={activeTemplateDefinition.label}
      />
    )
  }

  // ==================================================
  // workspace page
  // ==================================================

  if (page === 'workspace') {
    return (
      <div className="editor-app workspace-page">
        <EditorHeader page={page} onNavigate={setPage} canReview canOpenWorkspace />
        <StatusBanner message={statusMessage} global />
        <div className="workspace-commandbar">
          <div><span className="eyebrow">PIXEL EDITOR</span><strong>{gridDimensions} Workspace</strong></div>
          <div className="commandbar-status">
            <span>{hoveredPixel ? `X ${hoveredPixel.x}  Y ${hoveredPixel.y}` : 'Hover a pixel'}</span>
            <span>{usedColorCount} colors</span>
            <button onClick={exportProject}>Save Project</button>
            <button onClick={exportPatternCsv}>Pattern CSV</button>
            <button onClick={() => exportPng(10)}>Export 10× PNG</button>
            <button onClick={() => setPage('review')}>Review</button>
          </div>
        </div>

        <div className="workspace-part-switcher">
          <PartTabs
            tabs={finalPartTabs}
            activeId={activeTemplate}
            onSelect={selectPart}
          />
        </div>

        <div className="workspace-layout">
          <aside className="workspace-preview-panel">
            <div className="live-preview-card">
              <span className="eyebrow">NAVIGATOR</span>
              <h3>Design Preview</h3>
              <div className="design-preview-frame">
                {finalImage && (
                  <img
                    src={finalImage}
                    alt="Live edited design preview"
                    className="design-preview-image"
                  />
                )}
              </div>
              <p>Updates immediately when you paint, undo, or redo.</p>
            </div>
            <div className="workspace-tool-rail">
              <span className="eyebrow">TOOLS</span>
              <button className={activeTool === 'inspect' ? 'active' : ''} onClick={() => setActiveTool('inspect')} aria-pressed={activeTool === 'inspect'}>
                Inspect <span className="tool-shortcut">V</span>
              </button>
              <button className={activeTool === 'paint' ? 'active' : ''} onClick={() => setActiveTool('paint')} aria-pressed={activeTool === 'paint'}>
                Paint <span className="tool-shortcut">P</span>
              </button>
              <button className={activeTool === 'eyedropper' ? 'active' : ''} onClick={() => setActiveTool('eyedropper')} aria-pressed={activeTool === 'eyedropper'}>
                Eyedropper <span className="tool-shortcut">I</span>
              </button>
              <button
                onClick={replaceSelectedColor}
                disabled={!selectedPixel || !activePaintHex || selectedPixel.hex === activePaintHex}
              >
                Replace Color
              </button>
            </div>
          </aside>

          <div className="workspace-grid-panel">
            {pixelData.length > 0 && (
              <div className="grid-panel-card editor-canvas-panel">

                <div className="button-row">
                  <button
                    className={showCrossGuide ? 'active' : ''}
                    onClick={() => setShowCrossGuide((v) => !v)}
                    aria-pressed={showCrossGuide}
                  >
                    {showCrossGuide ? 'Hide Cross Guide' : 'Show Cross Guide'}
                  </button>

                  <button
                    className={showShadowMask ? 'active' : ''}
                    onClick={() => setShowShadowMask((v) => !v)}
                    aria-pressed={showShadowMask}
                  >
                    {showShadowMask ? 'Hide Shadow Mask' : 'Show Shadow Mask'}
                  </button>

                  <button onClick={undo} disabled={undoStack.length === 0}>
                    Undo
                  </button>

                  <button onClick={redo} disabled={redoStack.length === 0}>
                    Redo
                  </button>

                  <span className="toolbar-separator" />
                  <button onClick={() => setGridZoom((value) => Math.max(10, value - 2))} aria-label="Zoom out">−</button>
                  <span className="zoom-readout">{Math.round((gridZoom / 16) * 100)}%</span>
                  <button onClick={() => setGridZoom((value) => Math.min(28, value + 2))} aria-label="Zoom in">+</button>

                  <button
                    className={highlightSameColor ? 'active' : ''}
                    onClick={() => setHighlightSameColor((v) => !v)}
                    aria-pressed={highlightSameColor}
                  >
                    {highlightSameColor
                      ? 'Hide Same Color Highlight'
                      : 'Show Same Color Highlight'}
                  </button>

                  <button
                    className={contrastMode ? 'active' : ''}
                    onClick={() => setContrastMode((v) => !v)}
                    aria-pressed={contrastMode}
                  >
                    {contrastMode ? 'Hide Contrast Mode' : 'Show Contrast Mode'}
                  </button>
                </div>

                <p>
                  {activeTool === 'paint' && 'Paint mode · click a pixel to repaint it.'}
                  {activeTool === 'eyedropper' && 'Eyedropper · click a pixel to use its color.'}
                  {activeTool === 'inspect' && 'Inspect mode · click a pixel to view its parameters.'}
                </p>

                {finalPalette.length > 0 && (
                  <div className="paint-toolbar">
                    <p>
                      <strong>Paint color:</strong> {activePaintHex || 'None'}
                    </p>

                    <div className="paint-color-list">
                      {finalPalette.map((color) => (
                        <button
                          key={color.hex}
                          className={`paint-swatch ${
                            activePaintHex === color.hex ? 'active' : ''
                          }`}
                          style={{ backgroundColor: color.hex }}
                          onClick={() => setSelectedPaintHex(color.hex)}
                          title={color.hex}
                        />
                      ))}
                    </div>
                  </div>
                )}

                <div className={`grid-wrapper tool-${activeTool}`}>
                  <div
                    style={{
                      position: 'relative',
                      display: 'grid',
                      gridTemplateColumns: `repeat(${gridWidth}, ${cellSize}px)`,
                      gap: `${cellGap}px`,
                      width: 'fit-content',
                      margin: '0 auto',
                      backgroundColor: '#d0d0d0',
                    }}
                  >
                    {showCrossGuide && (
                      <>
                        <div
                          style={{
                            position: 'absolute',
                            top: 0,
                            bottom: 0,
                            left: '50%',
                            width: '2px',
                            backgroundColor: '#2b1d1d',
                            transform: 'translateX(-1px)',
                            pointerEvents: 'none',
                            zIndex: 5,
                          }}
                        />

                        <div
                          style={{
                            position: 'absolute',
                            left: 0,
                            right: 0,
                            top: `${horizontalGuideY}px`,
                            height: '2px',
                            backgroundColor: '#2b1d1d',
                            transform: 'translateY(-1px)',
                            pointerEvents: 'none',
                            zIndex: 5,
                          }}
                        />
                      </>
                    )}

                    {pixelData.map((p) => {
                      const isShadow = showShadowMask && p.masked
                      const mappedDisplayColor = contrastMode
                        ? contrastColorMap[p.hex] || p.hex
                        : p.hex
                      const displayColor = isShadow ? '#bdbdbd' : mappedDisplayColor

                      const isSelected =
                        selectedPixel &&
                        selectedPixel.x === p.x &&
                        selectedPixel.y === p.y

                      const isSameColor =
                        selectedPixel &&
                        highlightSameColor &&
                        selectedPixel.hex === p.hex

                      return (
                        <button
                          key={`${p.x}-${p.y}`}
                          onClick={() => handleGridPixelClick(p)}
                          onPointerDown={(event) => startPaintStroke(event, p)}
                          onPointerEnter={() => {
                            continuePaintStroke(p)
                            setHoveredPixel(p)
                          }}
                          disabled={p.masked}
                          onPointerLeave={() => setHoveredPixel(null)}
                          title={p.masked ? 'Outside drawable area' : `(${p.x}, ${p.y})`}
                          aria-label={p.masked ? `Masked pixel ${p.x}, ${p.y}` : `Pixel ${p.x}, ${p.y}, ${p.hex}`}
                          style={{
                            width: `${cellSize}px`,
                            height: `${cellSize}px`,
                            backgroundColor: displayColor,
                            border: isSelected
                              ? '2px solid red'
                              : isSameColor
                              ? '2px solid rgba(255, 0, 0, 0.35)'
                              : '1px solid rgba(0,0,0,0.08)',
                            padding: 0,
                            cursor: p.masked ? 'not-allowed' : 'pointer',
                            boxSizing: 'border-box',
                          }}
                        />
                      )
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="workspace-side-panel">
            <InspectorPanel
              colors={finalPalette}
              selectedPixel={selectedPixel}
              onSelectPaint={setSelectedPaintHex}
            />
          </div>
        </div>
      </div>
    )
  }

  // ==================================================
  // editor page
  // ==================================================

  return (
    <PreparationPage
      activePartPrepared={Boolean(activePart.matchedPixels)}
      activePartId={activeTemplate}
      activePartLabel={activeTemplateDefinition.label.replace('Dress — ', '')}
      adjustBox={adjustBox}
      allPartsFinalized={allPartsFinalized}
      allPartsPrepared={allPartsPrepared}
      canReview={hasAnyFinalPart}
      cropImageRef={cropImgRef}
      croppedImage={croppedImage}
      cropMeta={cropMeta}
      cropScale={cropScale}
      gridDimensions={gridDimensions}
      gridHeight={gridHeight}
      gridWidth={gridWidth}
      imageUrl={imageUrl}
      isGenerating={isGenerating}
      mainSelection={mainSelection}
      onAdjustKeyDown={handleAdjustKeyDown}
      onAdjustPointerDown={handleAdjustPointerDown}
      onAdjustPointerEnd={handleAdjustPointerEnd}
      onAdjustPointerMove={handleAdjustPointerMove}
      onGenerateShared={generateSharedDesign}
      onImageUpload={handleImageUpload}
      onNavigate={setPage}
      onNudgeAdjustBox={nudgeAdjustBox}
      onPartSelect={selectPart}
      onPreparePart={prepareCurrentPart}
      onProjectUpload={handleProjectUpload}
      onResetAdjustBox={() => createDefaultAdjustBoxForCrop()}
      onResizeAdjustBox={resizeAdjustBox}
      onSelectionPointerDown={handleSelectionPointerDown}
      onSelectionPointerEnd={handleSelectionPointerEnd}
      onSelectionPointerMove={handleSelectionPointerMove}
      onTemplateChange={handleTemplateChange}
      onUseSelectedArea={cropImage}
      partTabs={partTabs}
      sourceImageRef={imgRef}
      statusMessage={statusMessage}
      templateOptions={TEMPLATE_OPTIONS}
    />
  )
}

export default App
