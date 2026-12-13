import { contextBridge, ipcRenderer } from 'electron'
import { openExplorerChannel } from '../shared/ipc'

const dock = {
  openExplorer: () => ipcRenderer.send(openExplorerChannel),
}

contextBridge.exposeInMainWorld('dock', dock)

declare global {
  interface Window {
    dock: typeof dock
  }
}
