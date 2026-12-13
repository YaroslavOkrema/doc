import { app, BrowserWindow, dialog, screen, systemPreferences } from 'electron'
import { buttonSize, dividerSpace, panelHeight, panelInset, popupSpace, popupWidth, shadowSpace } from '../shared/layout'
import { join } from 'node:path'
import { channels } from '../shared/ipc'
import {
  addApp, hasApp, launchApp, listApps, profile, removeApp, restoreApps, runningApps,
  setStartVisible, toggleAutoHide,
} from './apps'
import { watchVisibility } from './visibility'

async function createWindow() {
  await restoreApps()
  function layout() {
    const area = screen.getPrimaryDisplay().workArea
    const apps = listApps()
    const divider = apps[0] === 'start' && apps.length > 1 ? dividerSpace : 0
    const trashWidth = buttonSize + dividerSpace
    const panelWidth = Math.max(2, apps.length) * buttonSize + 2 * panelInset + divider + trashWidth
    const width = Math.min(area.width, panelWidth + popupWidth + 2 * shadowSpace)
    const height = panelHeight + popupSpace + shadowSpace
    const bounds = {
      width, height,
      x: area.x + Math.round((area.width - width) / 2),
      y: area.y + area.height - height,
    }
    const visibleWidth = Math.min(panelWidth, width - 2 * shadowSpace)
    const panel = {
      x: bounds.x + Math.round((width - visibleWidth) / 2),
      y: bounds.y + popupSpace,
      width: visibleWidth,
      height: panelHeight,
    }
    return { bounds, panel }
  }

  let geometry = layout()
  const window = new BrowserWindow({
    ...geometry.bounds,
    show: false,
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
    geometry = layout()
    window.setBounds(geometry.bounds)
  }

  positionDock()
  screen.on('display-metrics-changed', positionDock)
  window.once('closed', () => screen.off('display-metrics-changed', positionDock))

  const contents = window.webContents
  function sendAccent() {
    contents.send(channels.accent, '#' + systemPreferences.getAccentColor().slice(0, 6))
  }
  contents.on('did-finish-load', sendAccent)
  systemPreferences.on('accent-color-changed', sendAccent)
  window.once('closed', () => systemPreferences.off('accent-color-changed', sendAccent))

  async function update(change: Promise<string | void>) {
    const error = await change
    if (window.isDestroyed()) return
    if (error) {
      contents.send(channels.error, error)
      return
    }
    positionDock()
    contents.send(channels.changed, profile())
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

  contents.ipc.on(channels.menu, (event, action: unknown, id: unknown) => {
    if (event.senderFrame !== contents.mainFrame) return
    switch (action) {
      case 'autoHide':
        void update(toggleAutoHide())
        break
      case 'remove':
        if (hasApp(id)) void update(removeApp(id))
        break
      case 'start':
        if (!hasApp('start')) void update(setStartVisible(true))
        break
      case 'choose':
        void chooseFile()
        break
      case 'quit':
        app.quit()
    }
  })
  contents.ipc.handle(channels.list, profile)
  contents.ipc.handle(channels.running, runningApps)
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
  watchVisibility(window, () => geometry.panel)
}

app.whenReady().then(createWindow).catch((error) => {
  console.error(error)
  app.exit(1)
})

app.on('window-all-closed', () => app.quit())
