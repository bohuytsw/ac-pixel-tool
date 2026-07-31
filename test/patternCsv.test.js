import test from 'node:test'
import assert from 'node:assert/strict'
import { GRID_HEIGHT, GRID_WIDTH } from '../src/constants.js'
import { isShadowPixel } from '../src/utils/grid.js'
import { createPatternCsv } from '../src/utils/patternCsv.js'

function patternPixels(width = GRID_WIDTH, height = GRID_HEIGHT, template = 'dress-front') {
  return Array.from({ length: width * height }, (_, index) => {
    const x = index % width
    const y = Math.floor(index / width)
    const blue = (x + y) % 5 === 0
    return {
      x, y,
      hex: blue ? '#0000FF' : '#FF0000',
      HUE: blue ? 20 : 1,
      VIVIDNESS: 15,
      BRIGHTNESS: 15,
      r: blue ? 0 : 255,
      g: 0,
      b: blue ? 255 : 0,
      masked: isShadowPixel(x, y, template),
    }
  })
}

test('CSV contains game parameters and a complete numbered grid', () => {
  const csv = createPatternCsv(patternPixels())
  const lines = csv.split('\r\n')
  assert.ok(lines.includes('Palette Index,HEX,HUE,VIVIDNESS,BRIGHTNESS,Pixel Count'))
  assert.ok(lines.some((line) => line.includes('#FF0000,1,15,15')))
  assert.ok(lines.some((line) => line.includes('#0000FF,20,15,15')))

  const gridHeaderIndex = lines.indexOf('Grid (palette indexes; X = masked)')
  const gridRows = lines.slice(gridHeaderIndex + 2)
  assert.equal(gridRows.length, GRID_HEIGHT)
  assert.ok(gridRows.every((row) => row.split(',').length === GRID_WIDTH + 1))
})

test('CSV marks masked cells with X and uses one-based rows and columns', () => {
  const lines = createPatternCsv(patternPixels()).split('\r\n')
  const gridHeaderIndex = lines.indexOf('Grid (palette indexes; X = masked)')
  const columnHeader = lines[gridHeaderIndex + 1].split(',')
  const firstRow = lines[gridHeaderIndex + 2].split(',')
  assert.equal(columnHeader[0], 'Row')
  assert.equal(columnHeader[1], '1')
  assert.equal(firstRow[0], '1')
  assert.equal(firstRow[1], 'X')
})

test('CSV palette counts equal the number of drawable pixels', () => {
  const pixels = patternPixels()
  const lines = createPatternCsv(pixels).split('\r\n')
  const paletteStart = lines.indexOf('Palette Index,HEX,HUE,VIVIDNESS,BRIGHTNESS,Pixel Count') + 1
  const count = lines.slice(paletteStart, paletteStart + 2)
    .reduce((sum, line) => sum + Number(line.split(',')[5]), 0)
  assert.equal(count, pixels.filter((pixel) => !pixel.masked).length)
})

test('CSV exports the 30 by 30 sleeves grid dimensions', () => {
  const lines = createPatternCsv(patternPixels(30, 30, 'dress-sleeves')).split('\r\n')
  assert.ok(lines.includes('Width,30'))
  assert.ok(lines.includes('Height,30'))

  const gridHeaderIndex = lines.indexOf('Grid (palette indexes; X = masked)')
  const gridRows = lines.slice(gridHeaderIndex + 2)
  assert.equal(gridRows.length, 30)
  assert.ok(gridRows.every((row) => row.split(',').length === 31))
})

test('CSV export rejects incomplete grids', () => {
  assert.throws(() => createPatternCsv([]), /complete pixel grid/)
})
