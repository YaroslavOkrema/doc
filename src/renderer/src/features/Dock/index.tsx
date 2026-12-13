import { useDock } from './useDock'
import trash from './trash.png'
import './dock.css'

export function Dock() {
  const {
    apps, running, launch, message, dragging, context, overTrash,
    onDragStart, onDragEnd, onDragOver, onDragLeave, onDrop,
  } = useDock()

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
            <button
              key={app.id}
              data-app-id={app.id}
              draggable
              onDragStart={event => onDragStart(event, app.id)}
              onDragEnd={onDragEnd}
              aria-label={app.name}
              aria-description={running.includes(app.id) ? 'Запущено' : undefined}
              onClick={() => launch(app)}
            >
              {app.icon ? <img src={app.icon} alt="" draggable={false} /> : app.name[0]}
              {running.includes(app.id) && <span className="running-dot" aria-hidden="true" />}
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
        <div className="trash" data-active={overTrash} title="Перетягніть сюди ярлик, щоб прибрати його з дока">
          <img src={trash} alt="Кошик" draggable={false} />
        </div>
        {message && <div className="error" role="alert">{message}</div>}
      </main>
      <div
        ref={context.menu}
        className="menu"
        popover="auto"
        role="menu"
        aria-label="Меню дока"
        onToggle={context.onToggle}
        onKeyDown={context.navigate}
      >
        {context.items.map(({ action, label, path, checked }) => (
          <button
            role={checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
            aria-checked={checked}
            key={action}
            onClick={() => context.select(action)}
          >
            <svg viewBox="0 0 20 20" aria-hidden="true">{checked !== false && <path d={path} />}</svg>
            {label}
          </button>
        ))}
      </div>
    </>
  )
}
