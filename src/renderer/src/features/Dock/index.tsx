import explorer from './explorer.svg'
import './dock.css'

export function Dock() {
  return (
    <main className="dock">
      <button type="button" title="Провідник" onClick={window.dock.openExplorer}>
        <img src={explorer} alt="Провідник" draggable={false} />
      </button>
    </main>
  )
}
