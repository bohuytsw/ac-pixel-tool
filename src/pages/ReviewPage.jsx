import CompactPalette from '../components/CompactPalette.jsx'
import EditorHeader from '../components/EditorHeader.jsx'
import PartTabs from '../components/PartTabs.jsx'
import StatusBanner from '../components/StatusBanner.jsx'

export default function ReviewPage({
  activePartId,
  activePaintHex,
  canReview,
  croppedImage,
  finalImage,
  gridDimensions,
  onExportPatternCsv,
  onExportPreviewPng,
  onExportProject,
  onExportRawPng,
  onNavigate,
  onOpenPaintMode,
  onOpenReplaceColor,
  onOpenWorkspace,
  onPartSelect,
  onSelectPaint,
  onToggleContrast,
  onToggleHighlight,
  palette,
  sourcePreviewImage,
  statusMessage,
  tabs,
  templateLabel,
}) {
  return (
    <div className="editor-app">
      <EditorHeader
        page="review"
        onNavigate={onNavigate}
        canReview={canReview}
        canOpenWorkspace={canReview}
      />
      <StatusBanner message={statusMessage} global />
      <main className="review-page">
        <div className="page-title-row">
          <div><span className="eyebrow">STEP 2 OF 3</span><h1>Review your conversion</h1></div>
          <button className="primary-action" onClick={onOpenWorkspace}>
            Open Grid Workspace
          </button>
        </div>

        <PartTabs
          tabs={tabs}
          activeId={activePartId}
          onSelect={onPartSelect}
        />

        <section className="comparison-stage">
          <figure className="comparison-pane">
            <figcaption><span>Source</span><strong>Cropped original</strong></figcaption>
            <div className="comparison-canvas source-canvas">
              <img src={sourcePreviewImage || croppedImage} alt={`${templateLabel} cropped original`} />
            </div>
          </figure>
          <div className="comparison-divider" aria-hidden="true">→</div>
          <figure className="comparison-pane">
            <figcaption><span>Result</span><strong>{gridDimensions} pixel design</strong></figcaption>
            <div className="comparison-canvas pixel-canvas">
              <img src={finalImage} alt={`${templateLabel} generated pixel design`} />
            </div>
          </figure>
        </section>

        <div className="review-bottom-grid">
          <CompactPalette
            colors={palette}
            activeHex={activePaintHex}
            onSelect={onSelectPaint}
          />
          <section className="future-tools-panel">
            <div className="section-heading">
              <div><span className="eyebrow">EDITING</span><h2>Quick tools</h2></div>
              <span className="status-dot">Ready</span>
            </div>
            <div className="tool-slot-grid">
              <button onClick={onOpenPaintMode}>Paint Mode</button>
              <button onClick={onToggleContrast}>Contrast</button>
              <button onClick={onToggleHighlight}>Highlight</button>
              <button onClick={onOpenReplaceColor}>Replace Color</button>
              <button onClick={onExportRawPng}>Raw PNG</button>
              <button onClick={onExportPreviewPng}>10× Preview</button>
              <button onClick={onExportPatternCsv}>Pattern CSV</button>
              <button onClick={onExportProject}>Save Project</button>
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}
