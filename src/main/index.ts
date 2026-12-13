import { app, BrowserWindow, dialog, Menu, screen } from 'electron'
import { join } from 'node:path'
import { channels } from '../shared/ipc'
import { addApp, hasApp, launchApp, listApps, removeApp, restoreApps, setStartVisible } from './apps'

async function createWindow() {
  await restoreApps()
  function dockWidth() {
    const count = listApps().length
    return Math.min(screen.getPrimaryDisplay().workArea.width, Math.max(184, 22 + count * 54))
  }

  const window = new BrowserWindow({
    width: dockWidth(),
    height: 68 + 36,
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
    const size = dockWidth()
    window.setBounds({
      width: size, height: 104,
      x: x + Math.round((width - size) / 2), y: y + height - 104 - 10,
    })
  }

  positionDock()
  screen.on('display-metrics-changed', positionDock)
  window.once('closed', () => screen.off('display-metrics-changed', positionDock))

  const contents = window.webContents
  async function update(change: Promise<string | void>) {
    const error = await change
    if (window.isDestroyed()) return
    if (error) {
      contents.send(channels.error, error)
      return
    }
    positionDock()
    contents.send(channels.changed, listApps())
  }

  async function chooseFile() {
    try {
      const { filePaths, canceled } = await dialog.showOpenDialog(window, {
        properties: ['openFile'],
        filters: [{ name: 'Програми та ярлики', extensions: ['exe', 'lnk'] }],
      })
      if (!canceled) await update(addApp(filePaths[0]))
    } catch (error) {
      console.error(error)
      if (!window.isDestroyed()) contents.send(channels.error, 'Не вдалося вибрати файл')
    }
  }

  contents.ipc.on(channels.menu, (event, id: unknown) => {
    if (event.senderFrame !== contents.mainFrame) return
    const items: Electron.MenuItemConstructorOptions[] = []
    if (hasApp(id)) {
      items.push({ label: 'Прибрати з дока', click: () => update(removeApp(id)) })
    }
    if (!hasApp('start')) {
      items.push({ label: 'Показати «Пуск»', click: () => update(setStartVisible(true)) })
    }
    items.push(
      { label: 'Додати програму…', click: chooseFile },
      { label: 'Вийти', click: () => app.quit() },
    )
    Menu.buildFromTemplate(items).popup({ window })
  })
  contents.ipc.handle(channels.list, listApps)
  contents.ipc.handle(channels.add, (event, path: unknown) => {
    if (event.senderFrame === contents.mainFrame) return update(addApp(path))
  })
  window.webContents.on('will-navigate', (event) => event.preventDefault())
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.ipc.handle(channels.launch, async (event, id: unknown) => {
    if (event.senderFrame !== window.webContents.mainFrame) return false
    try {
      await launchApp(id)
      return true
    } catch (error) {
      console.error('Failed to launch application', error)
      return false
    }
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
