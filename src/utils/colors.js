import { MAX_COLORS } from '../constants.js'

function linearizeSrgb(channel) {
  const value = channel / 255
  return value <= 0.04045
    ? value / 12.92
    : ((value + 0.055) / 1.055) ** 2.4
}

export function rgbToOklab(r, g, b) {
  const red = linearizeSrgb(r)
  const green = linearizeSrgb(g)
  const blue = linearizeSrgb(b)

  const l = 0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue
  const m = 0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue
  const s = 0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue
  const lRoot = Math.cbrt(l)
  const mRoot = Math.cbrt(m)
  const sRoot = Math.cbrt(s)

  return {
    L: 0.2104542553 * lRoot + 0.793617785 * mRoot - 0.0040720468 * sRoot,
    a: 1.9779984951 * lRoot - 2.428592205 * mRoot + 0.4505937099 * sRoot,
    b: 0.0259040371 * lRoot + 0.7827717662 * mRoot - 0.808675766 * sRoot,
  }
}

export function preparePalette(colors) {
  const uniqueColors = new Map()
  for (const color of colors) {
    if (!uniqueColors.has(color.hex)) {
      uniqueColors.set(color.hex, {
        ...color,
        oklab: rgbToOklab(color.r, color.g, color.b),
      })
    }
  }
  return [...uniqueColors.values()]
}

function perceptualDistance(first, second) {
  const firstLab = first.oklab ?? rgbToOklab(first.r, first.g, first.b)
  const secondLab = second.oklab ?? rgbToOklab(second.r, second.g, second.b)
  const dL = firstLab.L - secondLab.L
  const da = firstLab.a - secondLab.a
  const db = firstLab.b - secondLab.b
  return dL * dL + da * da + db * db
}

export function buildColorStats(pixels) {
  const colors = new Map()
  for (const pixel of pixels) {
    const entry = colors.get(pixel.hex)
    if (entry) entry.count += 1
    else colors.set(pixel.hex, { ...pixel, count: 1 })
  }
  return [...colors.values()].sort(
    (a, b) => b.count - a.count
      || (a.hex < b.hex ? -1 : a.hex > b.hex ? 1 : 0),
  )
}

export function findNearestColor(r, g, b, targetPalette, cache) {
  const key = (r << 16) | (g << 8) | b
  if (cache?.has(key)) return cache.get(key)

  const source = { oklab: rgbToOklab(r, g, b) }
  let closest = targetPalette[0]
  let shortestDistance = Infinity
  for (const color of targetPalette) {
    const distance = perceptualDistance(source, color)
    if (distance < shortestDistance) {
      shortestDistance = distance
      closest = color
    }
  }
  cache?.set(key, closest)
  return closest
}

export function limitPalette(pixels) {
  const stats = buildColorStats(pixels).map((color) => ({
    ...color,
    oklab: color.oklab ?? rgbToOklab(color.r, color.g, color.b),
  }))
  if (stats.length <= MAX_COLORS) return stats

  const selectedIndexes = new Set([0])
  const selected = [stats[0]]
  const nearestDistances = stats.map((color) => perceptualDistance(color, stats[0]))

  while (selected.length < MAX_COLORS) {
    let bestIndex = -1
    let bestGain = -1

    for (let candidateIndex = 0; candidateIndex < stats.length; candidateIndex += 1) {
      if (selectedIndexes.has(candidateIndex)) continue
      let gain = 0

      for (let colorIndex = 0; colorIndex < stats.length; colorIndex += 1) {
        const candidateDistance = perceptualDistance(stats[colorIndex], stats[candidateIndex])
        gain += stats[colorIndex].count
          * Math.max(0, nearestDistances[colorIndex] - candidateDistance)
      }

      if (gain > bestGain) {
        bestGain = gain
        bestIndex = candidateIndex
      }
    }

    if (bestIndex < 0) break
    selectedIndexes.add(bestIndex)
    selected.push(stats[bestIndex])
    for (let index = 0; index < stats.length; index += 1) {
      nearestDistances[index] = Math.min(
        nearestDistances[index],
        perceptualDistance(stats[index], stats[bestIndex]),
      )
    }
  }
  return selected
}

export function applyColor(pixel, color) {
  return {
    ...pixel,
    hex: color.hex,
    HUE: color.HUE,
    VIVIDNESS: color.VIVIDNESS,
    BRIGHTNESS: color.BRIGHTNESS,
    r: color.r,
    g: color.g,
    b: color.b,
  }
}

export function remapPixels(pixels, targetPalette) {
  const cache = new Map()
  const preparedTarget = preparePalette(targetPalette)
  return pixels.map((pixel) => applyColor(
    pixel,
    findNearestColor(pixel.r, pixel.g, pixel.b, preparedTarget, cache),
  ))
}
