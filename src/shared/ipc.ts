export interface DockApp {
  id: string
  name: string
  icon: string
}

export type DockEntry = string | DockApp
export type MenuAction = 'choose' | 'remove' | 'start' | 'quit'

export const channels = {
  menu: 'dock:menu',
  accent: 'dock:accent',
  launch: 'dock:launch',
  add: 'dock:add',
  list: 'dock:list',
  changed: 'dock:changed',
  error: 'dock:error',
} as const
