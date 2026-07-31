import { MAX_COLORS } from '../constants.js'

export default function CompactPalette({ colors, activeHex, onSelect }) {
  const selected = colors.find((color) => color.hex === activeHex)
  return (
    <section className="compact-palette" aria-label="Generated palette">
      <div className="section-heading">
        <div><span className="eyebrow">COLOR SYSTEM</span><h2>Palette</h2></div>
        <span className="count-badge">{colors.length} / {MAX_COLORS}</span>
      </div>
      <div className="palette-chips">
        {colors.map((color) => (
          <button
            key={color.hex}
            className={activeHex === color.hex ? 'color-chip active' : 'color-chip'}
            style={{ '--chip-color': color.hex }}
            onClick={() => onSelect(color.hex)}
            aria-label={`Inspect ${color.hex}`}
            aria-pressed={activeHex === color.hex}
          />
        ))}
      </div>
      {selected && (
        <div className="color-detail-row">
          <span className="detail-swatch" style={{ background: selected.hex }} />
          <strong>{selected.hex}</strong>
          <span>H {selected.HUE}</span>
          <span>V {selected.VIVIDNESS}</span>
          <span>B {selected.BRIGHTNESS}</span>
          <span>{selected.count} px</span>
        </div>
      )}
    </section>
  )
}
