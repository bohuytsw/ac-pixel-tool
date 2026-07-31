export default function PartTabs({ tabs, activeId, onSelect }) {
  return (
    <div className="part-tabs" role="tablist" aria-label="Dress parts">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          className={activeId === tab.id ? 'active' : ''}
          aria-selected={activeId === tab.id}
          disabled={tab.disabled}
          onClick={() => onSelect(tab.id)}
        >
          <span>{tab.label}</span>
          <small>{tab.status}</small>
        </button>
      ))}
    </div>
  )
}
