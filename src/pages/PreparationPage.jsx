import EditorHeader from '../components/EditorHeader.jsx'
import PartTabs from '../components/PartTabs.jsx'
import StatusBanner from '../components/StatusBanner.jsx'

export default function PreparationPage({
  activePartPrepared,
  activePartId,
  activePartLabel,
  adjustBox,
  allPartsFinalized,
  allPartsPrepared,
  canReview,
  cropImageRef,
  croppedImage,
  cropMeta,
  cropScale,
  gridDimensions,
  gridHeight,
  gridWidth,
  imageUrl,
  isGenerating,
  mainSelection,
  onAdjustKeyDown,
  onAdjustPointerDown,
  onAdjustPointerEnd,
  onAdjustPointerMove,
  onGenerateShared,
  onImageUpload,
  onNavigate,
  onNudgeAdjustBox,
  onPartSelect,
  onPreparePart,
  onProjectUpload,
  onResetAdjustBox,
  onResizeAdjustBox,
  onSelectionPointerDown,
  onSelectionPointerEnd,
  onSelectionPointerMove,
  onTemplateChange,
  onUseSelectedArea,
  partTabs,
  sourceImageRef,
  statusMessage,
  templateOptions,
}) {
  return (
    <div className="editor-app preparation-page">
      <EditorHeader
        page="preparation"
        onNavigate={onNavigate}
        canReview={canReview}
        canOpenWorkspace={canReview}
      />
      <main className="preparation-layout">
        <aside className="preparation-sidebar">
          <div className="sidebar-title"><span className="eyebrow">STEP 1 OF 3</span><h1>Prepare image</h1></div>

          <PartTabs
            tabs={partTabs}
            activeId={activePartId}
            onSelect={onPartSelect}
          />

          <section className="setting-group">
            <label htmlFor="project-upload">Open project</label>
            <input
              id="project-upload"
              type="file"
              accept=".json,.acpixel.json,application/json"
              onClick={(event) => { event.currentTarget.value = '' }}
              onChange={onProjectUpload}
            />
            <p>Resume a previously saved AC Pixel Studio project.</p>
          </section>

          <section className="setting-group">
            <label htmlFor="image-upload">Source image</label>
            <input
              id="image-upload"
              type="file"
              accept="image/*"
              onClick={(event) => { event.currentTarget.value = '' }}
              onChange={onImageUpload}
            />
          </section>

          <section className="setting-group">
            <label htmlFor="template-select">Clothing template</label>
            <select id="template-select" value={activePartId} onChange={onTemplateChange}>
              {templateOptions.map((template) => (
                <option key={template.id} value={template.id}>{template.label}</option>
              ))}
            </select>
            <p>Front and back use 32 × 41. Sleeves use a 30 × 30 crop and grid.</p>
          </section>

          <section className="setting-group crop-actions">
            <span className="setting-label">Crop selection</span>
            <button
              onClick={onUseSelectedArea}
              disabled={!mainSelection || mainSelection.width < 1 || mainSelection.height < 1}
            >
              Use selected area
            </button>
            <button onClick={onResetAdjustBox} disabled={!cropMeta}>
              Reset {gridWidth}:{gridHeight} box
            </button>
          </section>

          {adjustBox && (
            <section className="setting-group">
              <span className="setting-label">Fine position · 1 px</span>
              <div className="direction-controls" aria-label="Fine position controls">
                <button className="move-up" onClick={() => onNudgeAdjustBox(0, -1)} aria-label="Move up">↑</button>
                <button className="move-left" onClick={() => onNudgeAdjustBox(-1, 0)} aria-label="Move left">←</button>
                <button className="move-right" onClick={() => onNudgeAdjustBox(1, 0)} aria-label="Move right">→</button>
                <button className="move-down" onClick={() => onNudgeAdjustBox(0, 1)} aria-label="Move down">↓</button>
              </div>
              <div className="resize-controls">
                <button onClick={() => onResizeAdjustBox(-1)}>Smaller</button>
                <button onClick={() => onResizeAdjustBox(1)}>Larger</button>
              </div>
            </section>
          )}

          <button
            className="primary-action generate-action"
            onClick={onPreparePart}
            disabled={!adjustBox || isGenerating}
          >
            {isGenerating
              ? 'Preparing…'
              : `${activePartPrepared ? 'Reprepare' : 'Prepare'} ${activePartLabel}`}
          </button>
          <button
            className="primary-action shared-generate-action"
            onClick={onGenerateShared}
            disabled={!allPartsPrepared || isGenerating}
          >
            {allPartsFinalized ? 'Regenerate Shared 15-Color Design' : 'Generate Shared 15-Color Design'}
          </button>
          <StatusBanner message={statusMessage} />
        </aside>

        <section className="preparation-stage">
          <div className="stage-toolbar">
            <div><strong>{croppedImage ? 'Crop editor' : 'Source selection'}</strong><span>{croppedImage ? 'Drag the red frame to position the design' : 'Drag across the image to choose a working area'}</span></div>
            <span className="canvas-dimensions">{gridDimensions}</span>
          </div>
          <div className="stage-canvas">
            {!imageUrl && (
              <div className="empty-canvas-state"><span>＋</span><h2>Upload an image to begin</h2><p>Your image stays in this browser.</p></div>
            )}

            {imageUrl && !croppedImage && (
              <div
                className="image-wrapper source-selection-canvas"
                onPointerDown={onSelectionPointerDown}
                onPointerMove={onSelectionPointerMove}
                onPointerUp={onSelectionPointerEnd}
                onPointerCancel={onSelectionPointerEnd}
              >
                <img ref={sourceImageRef} src={imageUrl} alt="Uploaded source" className="preview-image" draggable={false} />
                {mainSelection && <div className="selection-box" style={{ left: mainSelection.x, top: mainSelection.y, width: mainSelection.width, height: mainSelection.height }} />}
              </div>
            )}

            {croppedImage && (
              <div className="crop-editor-wrapper crop-stage-image">
                <img ref={sourceImageRef} src={imageUrl} alt="" className="source-backing-image" aria-hidden="true" />
                <img ref={cropImageRef} src={croppedImage} alt="Crop editor" className="crop-editor-image" />
                {adjustBox && (
                  <div
                    className="part-draft-box"
                    role="button"
                    tabIndex={0}
                    aria-label={`Drag to reposition the ${gridWidth} by ${gridHeight} crop area`}
                    onPointerDown={onAdjustPointerDown}
                    onPointerMove={onAdjustPointerMove}
                    onPointerUp={onAdjustPointerEnd}
                    onPointerCancel={onAdjustPointerEnd}
                    onKeyDown={onAdjustKeyDown}
                    style={{ left: adjustBox.x * cropScale.x, top: adjustBox.y * cropScale.y, width: adjustBox.width * cropScale.x, height: adjustBox.height * cropScale.y }}
                  >
                    <span className="crop-frame-label">{gridWidth}:{gridHeight} · Drag</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  )
}
