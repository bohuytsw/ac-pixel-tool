export function createCanvas(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

export function drawImageRegion(image, sourceRect, options = {}) {
  const {
    targetWidth = Math.max(1, Math.round(sourceRect.sourceWidth)),
    targetHeight = Math.max(1, Math.round(sourceRect.sourceHeight)),
    smoothing = true,
    background = '#ffffff',
  } = typeof options === 'boolean' ? { smoothing: options } : options
  const canvas = createCanvas(targetWidth, targetHeight)
  const context = canvas.getContext('2d')
  context.imageSmoothingEnabled = smoothing
  if (smoothing) context.imageSmoothingQuality = 'high'
  if (background) {
    context.fillStyle = background
    context.fillRect(0, 0, targetWidth, targetHeight)
  }
  context.drawImage(image, sourceRect.sourceX, sourceRect.sourceY,
    sourceRect.sourceWidth, sourceRect.sourceHeight,
    0, 0, targetWidth, targetHeight)
  return canvas
}

function getPixelDimensions(pixels) {
  if (!Array.isArray(pixels) || pixels.length === 0) {
    throw new Error('A complete pixel grid is required')
  }
  const width = Math.max(...pixels.map((pixel) => pixel.x)) + 1
  const height = Math.max(...pixels.map((pixel) => pixel.y)) + 1
  if (width * height !== pixels.length) {
    throw new Error('Pixel coordinates do not form a complete rectangular grid')
  }
  return { width, height }
}

export function pixelsToCanvas(pixels, scale = 1) {
  const { width, height } = getPixelDimensions(pixels)
  const canvas = createCanvas(width, height)
  const context = canvas.getContext('2d')
  const imageData = context.createImageData(width, height)
  pixels.forEach((pixel, index) => {
    const offset = index * 4
    imageData.data[offset] = pixel.r
    imageData.data[offset + 1] = pixel.g
    imageData.data[offset + 2] = pixel.b
    imageData.data[offset + 3] = pixel.masked ? 0 : 255
  })
  context.putImageData(imageData, 0, 0)
  if (scale === 1) return canvas

  const scaledCanvas = createCanvas(width * scale, height * scale)
  const scaledContext = scaledCanvas.getContext('2d')
  scaledContext.imageSmoothingEnabled = false
  scaledContext.drawImage(canvas, 0, 0, scaledCanvas.width, scaledCanvas.height)
  return scaledCanvas
}

export function pixelsToDataUrl(pixels, scale = 1) {
  return pixelsToCanvas(pixels, scale).toDataURL('image/png')
}
