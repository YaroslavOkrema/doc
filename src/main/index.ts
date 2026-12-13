import { app, BrowserWindow, Menu, screen } from 'electron'
import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { openExplorerChannel } from '../shared/ipc'

async function createWindow() {
  const window = new BrowserWindow({
    width: 76,
    height: 68,
    backgroundColor: '#00000000',
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  function positionDock() {
    const { x, y, width, height } = screen.getPrimaryDisplay().workArea
    const [dockWidth, dockHeight] = window.getSize()
    window.setPosition(x + Math.round((width - dockWidth) / 2), y + height - dockHeight - 10)
  }

  positionDock()
  screen.on('display-metrics-changed', positionDock)
  window.once('closed', () => screen.off('display-metrics-changed', positionDock))

  const menu = Menu.buildFromTemplate([{ label: 'Вийти', click: () => app.quit() }])
  window.webContents.on('context-menu', () => menu.popup({ window }))
  window.webContents.on('will-navigate', (event) => event.preventDefault())
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.ipc.on(openExplorerChannel, (event) => {
    if (event.senderFrame !== window.webContents.mainFrame) return

    const explorer = join(process.env.SystemRoot ?? 'C:\\Windows', 'explorer.exe')
    const child = spawn(explorer, [], { stdio: 'ignore', detached: true })
    child.once('error', (error) => console.error('Failed to launch Explorer', error))
    child.unref()
  })

  const devUrl = process.env.ELECTRON_RENDERER_URL
  if (!app.isPackaged && devUrl) {
    await window.loadURL(devUrl)
  } else {
    await window.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(createWindow).catch((error) => {
  console.error(error)
  app.exit(1)
})

app.on('window-all-closed', () => app.quit())
