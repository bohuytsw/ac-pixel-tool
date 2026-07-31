import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const sourceUrl = new URL('../src/data/acnh_palette.json', import.meta.url)
const outputUrl = new URL('../src/data/acnh_palette.generated.json', import.meta.url)
const colors = JSON.parse(await readFile(sourceUrl, 'utf8'))
const unique = new Map()

for (const color of colors) {
  if (!unique.has(color.hex)) unique.set(color.hex, color)
}

await writeFile(outputUrl, `${JSON.stringify([...unique.values()])}\n`, 'utf8')

console.log(`Generated ${fileURLToPath(outputUrl)} with ${unique.size} unique colors (${colors.length - unique.size} duplicates removed).`)
