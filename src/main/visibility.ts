import { screen, systemPreferences, type BrowserWindow, type Rectangle } from 'electron'
import koffi from 'koffi'
import { autoHide } from './apps'
import { channels } from '../shared/ipc'
import { shadowSpace } from '../shared/layout'

const user = koffi.load('user32.dll')
const foreground = user.func('void * __stdcall GetForegroundWindow()')
const className = user.func('int __stdcall GetClassNameW(void *hwnd, void *name, int size)')
const minimized = user.func('int __stdcall IsIconic(void *hwnd)')
const windowRect = user.func('int __stdcall GetWindowRect(void *hwnd, void *rect)')
const attribute = koffi.load('dwmapi.dll').func(
  'int __stdcall DwmGetWindowAttribute(void *hwnd, uint32_t key, void *outRect, uint32_t size)'
)
const extendedFrameBounds = 9
const name = Buffer.alloc(512)
const rect = new Int32Array(4)

type Coverage = 'clear' | 'overlap' | 'fullscreen'

function coverage(own: bigint, previous: Coverage, panel: Rectangle): Coverage {
  const hwnd = foreground()
  if (!hwnd || koffi.address(hwnd) === own) return previous
  if (minimized(hwnd)) return 'clear'
  const length = className(hwnd, name, name.length / 2)
  switch (name.toString('utf16le', 0, length * 2)) {
    case 'Progman':
    case 'WorkerW':
      return 'clear'
    case 'Shell_TrayWnd':
    case 'Shell_SecondaryTrayWnd':
      return previous
  }

  // DWM excludes the invisible resize border of a maximized browser.
  if (attribute(hwnd, extendedFrameBounds, rect, rect.byteLength) !== 0 &&
      !windowRect(hwnd, rect)) return previous
  const [left, top, right, bottom] = rect
  const display = screen.getPrimaryDisplay()
  const monitor = screen.dipToScreenRect(null, display.bounds)
  if (left <= monitor.x && top <= monitor.y &&
      right >= monitor.x + monitor.width && bottom >= monitor.y + monitor.height) {
    return 'fullscreen'
  }
  const area = screen.dipToScreenRect(null, panel)
  if (left < area.x + area.width && right > area.x &&
      top < area.y + area.height && bottom > area.y) return 'overlap'
  return 'clear'
}

export function watchVisibility(window: BrowserWindow, getPanel: () => Rectangle) {
  const own = window.getNativeWindowHandle().readBigUInt64LE()
  let menuOpen = false
  let previous: Coverage = 'clear'
  let entered = 0
  let left = 0
  let revealed = false
  let hideAt = 0
  const exitMs = 140
  const contents = window.webContents
  contents.ipc.on(channels.menuOpen, (event, open) => {
    if (event.senderFrame === contents.mainFrame) menuOpen = open === true
  })
  contents.on('did-start-loading', () => { menuOpen = false })

  function tick() {
    const panel = getPanel()
    previous = coverage(own, previous, panel)
    const now = performance.now()
    // Global cursor coordinates still update during Explorer's native drag loop.
    const { x, y } = screen.getCursorScreenPoint()
    const bottom = panel.y + panel.height + shadowSpace
    const inside = x >= panel.x && x < panel.x + panel.width && y >= panel.y && y < bottom
    const trigger = inside && y >= bottom - 6 && Math.abs(x - panel.x - panel.width / 2) <= 72

    if (previous !== 'overlap' || !autoHide) {
      entered = left = 0
      revealed = false
    } else if (menuOpen || (window.isVisible() && inside)) {
      revealed = true
      left = entered = 0
    } else if (revealed) {
      left ||= now
      if (now - left >= 350) revealed = false
    } else if (trigger) {
      entered ||= now
      if (now - entered >= 180) revealed = true
    } else {
      entered = 0
    }

    const visible = previous !== 'fullscreen' && (!autoHide || previous === 'clear' || revealed)
    if (visible) {
      if (window.isVisible() && !hideAt) return
      hideAt = 0
      window.setIgnoreMouseEvents(false)
      if (!window.isVisible()) window.showInactive()
      contents.send(channels.visibility, true, exitMs)
      return
    }

    if (!window.isVisible()) return
    if (!hideAt) {
      // Release the underlying window as soon as the exit starts.
      window.setIgnoreMouseEvents(true)
      contents.send(channels.visibility, false, exitMs)
      hideAt = systemPreferences.getAnimationSettings().prefersReducedMotion ? now : now + exitMs
    }
    if (previous === 'fullscreen' || now >= hideAt) {
      window.hide()
      hideAt = 0
    }
  }

  tick()
  const timer = setInterval(tick, 50)
  window.once('closed', () => clearInterval(timer))
}
