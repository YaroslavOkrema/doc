export interface DockApp {
  id: string
  name: string
  icon: string
}

export type DockEntry = string | DockApp
export type DockProfile = { entries: DockEntry[], autoHide: boolean }
export type MenuAction = 'choose' | 'remove' | 'start' | 'autoHide' | 'quit'

export const channels = {
  visibility: 'dock:visibility',
  menuOpen: 'dock:menu-open',
  menu: 'dock:menu',
  accent: 'dock:accent',
  launch: 'dock:launch',
  add: 'dock:add',
  list: 'dock:list',
  running: 'dock:running',
  changed: 'dock:changed',
  error: 'dock:error',
} as const
