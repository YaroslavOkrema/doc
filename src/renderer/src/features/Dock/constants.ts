import explorer from './explorer.svg'
import start from './start.svg'
import steam from './steam.png'
import webstorm from './webstorm.png'

export const apps = [
  { id: 'start', name: 'Пуск', icon: start },
  { id: 'explorer', name: 'Провідник', icon: explorer },
  { id: 'steam', name: 'Steam', icon: steam },
  { id: 'webstorm', name: 'WebStorm', icon: webstorm },
] as const

export const menuItems = [
  { action: 'choose', label: 'Додати програму…', path: 'M3 10h14M10 3v14' },
  { action: 'start', label: 'Показати «Пуск»', path: 'M2 2h16v16H2zM10 2v16M2 10h16' },
  { action: 'remove', label: 'Прибрати з дока', path: 'M3 10h14' },
  { action: 'autoHide', label: 'Автоприховування', path: 'M3 10l5 5 9-10' },
  { action: 'quit', label: 'Вийти', path: 'M10 2v8M6 4.5a7 7 0 1 0 8 0' },
] as const
