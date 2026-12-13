import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { channels, type DockEntry } from '../shared/ipc'

const dock = {
  launchApp: (id: string): Promise<boolean> => ipcRenderer.invoke(channels.launch, id),
  addFile: (file: File): Promise<void> =>
    ipcRenderer.invoke(channels.add, webUtils.getPathForFile(file)),
  listApps: (): Promise<DockEntry[]> => ipcRenderer.invoke(channels.list),
  subscribe(onChange: (apps: DockEntry[]) => void, onError: (message: string) => void) {
    const changed = (_: Electron.IpcRendererEvent, apps: DockEntry[]) => onChange(apps)
    const error = (_: Electron.IpcRendererEvent, message: string) => onError(message)
    ipcRenderer.on(channels.changed, changed)
    ipcRenderer.on(channels.error, error)
    return () => {
      ipcRenderer.off(channels.changed, changed)
      ipcRenderer.off(channels.error, error)
    }
  },
}

contextBridge.exposeInMainWorld('dock', dock)

window.addEventListener('contextmenu', event => {
  event.preventDefault()
  const button = event.target instanceof Element && event.target.closest('button')
  ipcRenderer.send(channels.menu, button ? button.dataset.appId : undefined)
})

// Prevent navigation even when a file lands outside the React panel.
window.addEventListener('dragover', event => event.preventDefault())
window.addEventListener('drop', event => event.preventDefault())

declare global {
  interface Window {
    dock: typeof dock
  }
}
