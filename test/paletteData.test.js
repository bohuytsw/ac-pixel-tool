import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { preparePalette } from '../src/utils/colors.js'

const sourceUrl = new URL('../src/data/acnh_palette.json', import.meta.url)
const generatedUrl = new URL('../src/data/acnh_palette.generated.json', import.meta.url)

test('generated palette is the deterministic canonical subset of the source data', async () => {
  const source = JSON.parse(await readFile(sourceUrl, 'utf8'))
  const generated = JSON.parse(await readFile(generatedUrl, 'utf8'))
  const canonical = preparePalette(source).map((color) => ({
    HUE: color.HUE,
    VIVIDNESS: color.VIVIDNESS,
    BRIGHTNESS: color.BRIGHTNESS,
    hex: color.hex,
    r: color.r,
    g: color.g,
    b: color.b,
  }))

  assert.equal(source.length, 6750)
  assert.equal(generated.length, 5837)
  assert.deepEqual(generated, canonical)
})
