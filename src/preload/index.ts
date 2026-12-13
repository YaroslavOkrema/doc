import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { channels, type DockEntry, type MenuAction } from '../shared/ipc'

const dock = {
  menuAction: (action: MenuAction, id?: string) => ipcRenderer.send(channels.menu, action, id),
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

ipcRenderer.on(channels.accent, (_, color: string) => {
  document.documentElement.style.setProperty('--accent', color)
})
window.addEventListener('contextmenu', event => event.preventDefault())

// Prevent navigation even when a file lands outside the React panel.
window.addEventListener('dragover', event => event.preventDefault())
window.addEventListener('drop', event => event.preventDefault())

declare global {
  interface Window {
    dock: typeof dock
  }
}
