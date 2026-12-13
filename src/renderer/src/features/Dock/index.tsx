import { useDock } from './useDock'
import './dock.css'

export function Dock() {
  const { apps, launch, message, dragging, onDragOver, onDragLeave, onDrop, context } = useDock()

  return (
    <>
      <main
        className="dock"
        data-dragging={dragging}
        onContextMenu={context.openMenu}
        onDragEnter={onDragOver}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
      >
        <div className="buttons">
          {apps.map(app => (
            <button key={app.id} data-app-id={app.id} aria-label={app.name} onClick={() => launch(app)}>
              {app.icon ? <img src={app.icon} alt="" draggable={false} /> : app.name[0]}
              <span className="tooltip" aria-hidden="true">{app.name}</span>
            </button>
          ))}
          {!apps.length && (
            <button className="empty" aria-label="Додати програму" onClick={() => context.select('choose')}>
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h14M10 3v14" /></svg>
              <span className="tooltip" aria-hidden="true">Додати програму</span>
            </button>
          )}
        </div>
        {message && <div className="error" role="alert">{message}</div>}
      </main>
      <div
        ref={context.menu}
        className="menu"
        popover="auto"
        role="menu"
        aria-label="Меню дока"
        onToggle={context.focusFirst}
        onKeyDown={context.navigate}
      >
        {context.items.map(({ action, label, path }) => (
          <button role="menuitem" key={action} onClick={() => context.select(action)}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d={path} /></svg>
            {label}
          </button>
        ))}
      </div>
    </>
  )
}
