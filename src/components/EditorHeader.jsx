const WORKFLOW_STEPS = [
  ['preparation', '1', 'Preparation'],
  ['review', '2', 'Review'],
  ['workspace', '3', 'Grid Workspace'],
]

export default function EditorHeader({ page, onNavigate, canReview, canOpenWorkspace }) {
  return (
    <header className="editor-header">
      <button className="brand-button" onClick={() => onNavigate('preparation')}>
        <span className="brand-mark">AC</span>
        <span>Pixel Tool</span>
      </button>
      <nav className="workflow-nav" aria-label="Workflow">
        {WORKFLOW_STEPS.map(([id, number, label]) => {
          const disabled = id === 'review' ? !canReview : id === 'workspace' && !canOpenWorkspace
          return (
            <button
              key={id}
              className={page === id ? 'workflow-step active' : 'workflow-step'}
              onClick={() => onNavigate(id)}
              disabled={disabled}
              aria-current={page === id ? 'step' : undefined}
            >
              <span>{number}</span>{label}
            </button>
          )
        })}
      </nav>
    </header>
  )
}
