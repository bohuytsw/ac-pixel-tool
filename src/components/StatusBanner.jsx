export default function StatusBanner({ message, global = false }) {
  if (!message) return null

  return (
    <div
      className={`${global ? 'global-status ' : ''}status-message ${message.type}`}
      role={message.type === 'error' ? 'alert' : 'status'}
    >
      {message.text}
    </div>
  )
}
