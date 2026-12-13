export interface DockApp {
  id: string
  name: string
  icon: string
}

export type DockEntry = string | DockApp

export const channels = {
  menu: 'dock:menu',
  launch: 'dock:launch',
  add: 'dock:add',
  list: 'dock:list',
  changed: 'dock:changed',
  error: 'dock:error',
} as const
