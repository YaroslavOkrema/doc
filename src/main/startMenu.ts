import koffi from 'koffi'

const WM_SYSCOMMAND = 0x0112
const SC_TASKLIST = 0xf130

export function openStartMenu() {
  const user32 = koffi.load('user32.dll')
  const findWindow = user32.func('void * __stdcall FindWindowW(str16 className, str16 title)')
  const postMessage = user32.func(
    'int __stdcall PostMessageW(void *window, uint32_t message, uintptr_t command, intptr_t param)'
  )
  const taskbar = findWindow('Shell_TrayWnd', null)
  if (!taskbar || !postMessage(taskbar, WM_SYSCOMMAND, SC_TASKLIST, 0)) {
    throw new Error('Cannot open Windows Start menu')
  }
}
