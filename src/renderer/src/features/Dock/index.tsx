import { useDock } from './useDock'
import './dock.css'

export function Dock() {
  const { apps, launch, message, dragging, onDragOver, onDragLeave, onDrop } = useDock()

  return (
    <main
      className="dock"
      data-dragging={dragging}
      onDragEnter={onDragOver}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <div className="buttons">
        {apps.map((app) => (
          <button key={app.id} data-app-id={app.id} type="button" title={app.name} onClick={() => launch(app)}>
            {app.icon ? <img src={app.icon} alt={app.name} draggable={false} /> : app.name[0]}
          </button>
        ))}
      </div>
      {message && <div className="error" role="alert">{message}</div>}
    </main>
  )
}
