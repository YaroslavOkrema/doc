import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { channels, type DockProfile, type MenuAction } from '../shared/ipc'

const dock = {
  menuOpen: (open: boolean) => ipcRenderer.send(channels.menuOpen, open),
  menuAction: (action: MenuAction, id?: string) => ipcRenderer.send(channels.menu, action, id),
  launchApp: (id: string): Promise<boolean> => ipcRenderer.invoke(channels.launch, id),
  addFile: (file: File): Promise<void> =>
    ipcRenderer.invoke(channels.add, webUtils.getPathForFile(file)),
  profile: (): Promise<DockProfile> => ipcRenderer.invoke(channels.list),
  runningApps: (): Promise<string[]> => ipcRenderer.invoke(channels.running),
  subscribe(onChange: (profile: DockProfile) => void, onError: (message: string) => void) {
    const changed = (_: Electron.IpcRendererEvent, profile: DockProfile) => onChange(profile)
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

ipcRenderer.on(channels.visibility, (_, visible: boolean, exitMs: number) => {
  const root = document.documentElement
  root.style.setProperty('--exit-duration', exitMs + 'ms')
  root.toggleAttribute('data-hiding', !visible)
})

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
