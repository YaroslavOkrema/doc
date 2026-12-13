import { app, nativeImage, shell } from 'electron'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFile, rename, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, extname, isAbsolute, join, normalize } from 'node:path'
import type { DockApp, DockEntry } from '../shared/ipc'
import { openStartMenu } from './startMenu'
import { runningPaths } from './running'

export const executables = {
  explorer: join(process.env.SystemRoot ?? 'C:\\Windows', 'explorer.exe'),
  steam: String.raw`D:\Steam\steam.exe`,
  webstorm: String.raw`D:\WebStorm\WebStorm 2024.3.1.1\bin\webstorm64.exe`,
}

const defaults = new Map<string, string>(Object.entries(executables))
const files = new Map<string, string>()
const shortcutTargets = new Map<string, string>()
const customApps = new Map<string, DockApp>()
let showStart = true
export let autoHide = true

export function profile() {
  return { entries: listApps(), autoHide }
}

export function runningApps() {
  const paths = runningPaths()
  return Array.from(files)
    .filter(([id, file]) => paths.has((shortcutTargets.get(id) ?? file).toLowerCase()))
    .map(([id]) => id)
}

export function listApps(): DockEntry[] {
  const entries = Array.from(files.keys(), id => customApps.get(id) ?? id)
  return showStart ? ['start', ...entries] : entries
}

export function hasApp(id: unknown): id is string {
  if (id === 'start') return showStart
  return typeof id === 'string' && files.has(id)
}

const storage = () => join(app.getPath('userData'), 'dock-apps.json')

function supported(file: unknown): file is string {
  return typeof file === 'string' && isAbsolute(file) &&
    ['.lnk', '.exe'].includes(extname(file).toLowerCase())
}

function includesFile(file: string) {
  return Array.from(files.values()).some(path => normalize(path).toLowerCase() === file.toLowerCase())
}

async function loadIcon(id: string, file: string) {
  let source = file
  if (extname(file).toLowerCase() === '.lnk') {
    try {
      const { target, icon } = shell.readShortcutLink(file)
      if (target) shortcutTargets.set(id, normalize(target))
      source = target || file
      // Web app shortcuts often store their own artwork outside the browser executable.
      if (icon && extname(icon).toLowerCase() === '.ico') {
        const image = nativeImage.createFromPath(icon)
        if (!image.isEmpty()) return image.toDataURL()
      }
    } catch (error) {
      console.warn('Cannot read shortcut icon', error)
    }
  }
  return (await app.getFileIcon(source, { size: 'large' })).toDataURL()
}

async function register(file: string) {
  const id = randomUUID()
  const name = basename(file, extname(file))
  let icon = ''
  try {
    icon = await loadIcon(id, file)
  } catch (error) {
    console.warn('Cannot load application icon', error)
  }
  files.set(id, file)
  customApps.set(id, { id, name, icon })
}

export async function restoreApps() {
  let data: unknown
  try {
    data = JSON.parse(await readFile(storage(), 'utf8'))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    data = []
  }
  // Older profiles only stored custom paths, with all built-ins implicitly enabled.
  if (Array.isArray(data)) data = { items: [...defaults.keys(), ...data] }
  if (!data || typeof data !== 'object' || !('items' in data) || !Array.isArray(data.items)) {
    throw new Error('Invalid dock list')
  }
  showStart = !('showStart' in data) || data.showStart !== false
  autoHide = !('autoHide' in data) || data.autoHide !== false
  for (const item of data.items) {
    const builtin = defaults.get(item)
    if (builtin) files.set(item, builtin)
    else if (supported(item) && !includesFile(normalize(item))) await register(normalize(item))
  }
}

function storedItems(exclude?: string) {
  return Array.from(files)
    .filter(([id]) => id !== exclude)
    .map(([id, path]) => defaults.has(id) ? id : path)
}

async function save(items: string[], startVisible = showStart, hide = autoHide) {
  const temp = storage() + '.tmp'
  await writeFile(temp, JSON.stringify({ items, showStart: startVisible, autoHide: hide }, null, 2))
  await rename(temp, storage())
}

async function addFile(path: unknown) {
  if (!supported(path)) return 'Лише .lnk та .exe'
  const file = normalize(path)
  if (!(await stat(file)).isFile()) return 'Потрібен файл'
  if (includesFile(file)) return

  const builtin = Array.from(defaults).find(([, path]) => path.toLowerCase() === file.toLowerCase())
  await save([...storedItems(), builtin?.[0] ?? file])
  if (builtin) files.set(builtin[0], builtin[1])
  else await register(file)
}

// Serialize all changes to the same profile.
let pending = Promise.resolve()
function enqueue(change: () => Promise<string | void>) {
  const result = pending.then(change).catch(error => {
    console.error('Cannot update dock', error)
    return 'Не вдалося оновити док'
  })
  pending = result.then(() => undefined)
  return result
}

export function addApp(path: unknown) {
  return enqueue(() => addFile(path))
}

export function toggleAutoHide() {
  return enqueue(async () => {
    await save(storedItems(), showStart, !autoHide)
    autoHide = !autoHide
  })
}

export function setStartVisible(visible: boolean) {
  return enqueue(async () => {
    await save(storedItems(), visible)
    showStart = visible
  })
}

export function removeApp(id: string) {
  if (id === 'start') return setStartVisible(false)
  return enqueue(async () => {
    if (!hasApp(id)) return
    await save(storedItems(id))
    files.delete(id)
    shortcutTargets.delete(id)
    customApps.delete(id)
  })
}

export async function launchApp(id: unknown) {
  if (id === 'start' && showStart) return openStartMenu()
  const file = typeof id === 'string' && files.get(id)
  if (!file) throw new Error('Unknown application')

  if (extname(file).toLowerCase() === '.lnk') {
    const error = await shell.openPath(file)
    if (error) throw new Error(error)
    return
  }

  return new Promise<void>((resolve, reject) => {
    const child = spawn(file, [], { cwd: dirname(file), stdio: 'ignore', detached: true })
    child.once('error', reject)
    child.once('spawn', () => {
      child.unref()
      resolve()
    })
  })
}
