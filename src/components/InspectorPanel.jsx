import { MAX_COLORS } from '../constants.js'

export default function InspectorPanel({ colors, selectedPixel, onSelectPaint }) {
  return (
    <div className="right-panel">
      <div className="panel-card">
        <h3>Palette Summary</h3>
        <p><strong>Used colors:</strong> {colors.length} / {MAX_COLORS}</p>
      </div>

      {selectedPixel && (
        <div className="panel-card">
          <h3>Selected Pixel Info</h3>
          <div className="pixel-info">
            <div className="pixel-info-swatch" style={{ backgroundColor: selectedPixel.hex }} />
            <div>
              <p><strong>Position:</strong> ({selectedPixel.x}, {selectedPixel.y})</p>
              <p><strong>HEX:</strong> {selectedPixel.hex}</p>
              <p><strong>HUE:</strong> {selectedPixel.HUE}</p>
              <p><strong>VIVIDNESS:</strong> {selectedPixel.VIVIDNESS}</p>
              <p><strong>BRIGHTNESS:</strong> {selectedPixel.BRIGHTNESS}</p>
              <p><strong>RGB:</strong> ({selectedPixel.r}, {selectedPixel.g}, {selectedPixel.b})</p>
            </div>
          </div>
        </div>
      )}

      {colors.length > 0 && (
        <div className="panel-card">
          <h3>Final Palette</h3>
          <div className="palette-list">
            {colors.map((color) => (
              <button
                key={color.hex}
                className="palette-item"
                onClick={() => onSelectPaint(color.hex)}
                title={`${color.hex} · ${color.count} px`}
                aria-label={`Use ${color.hex} as paint`}
              >
                <span className="palette-swatch" style={{ backgroundColor: color.hex }} />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
