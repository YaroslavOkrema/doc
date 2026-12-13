import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react'
import type { DockApp, DockEntry } from '../../../../shared/ipc'
import { apps as defaults } from './constants'
import { useDockMenu } from './useDockMenu'

export function useDock() {
  const [entries, setEntries] = useState<DockEntry[]>([])
  const [dragging, setDragging] = useState(false)
  const [message, setMessage] = useState('')
  const timer = useRef<number | undefined>(undefined)
  const apps = entries.flatMap<DockApp>(entry =>
    typeof entry === 'string' ? defaults.filter(app => app.id === entry) : [entry]
  )

  const context = useDockMenu(entries.includes('start'))

  const notify = useCallback((text: string) => {
    window.clearTimeout(timer.current)
    setMessage(text)
    timer.current = window.setTimeout(() => setMessage(''), 3000)
  }, [])

  useEffect(() => {
    const unsubscribe = window.dock.subscribe(setEntries, notify)
    window.dock.listApps().then(setEntries).catch(() => notify('Список недоступний'))
    return () => {
      unsubscribe()
      window.clearTimeout(timer.current)
    }
  }, [notify])

  async function launch(app: DockApp) {
    setMessage('')
    try {
      if (!(await window.dock.launchApp(app.id))) notify(app.name + ' — збій запуску')
    } catch (error) {
      console.error(error)
      notify(app.name + ' — збій запуску')
    }
  }

  function onDragOver(event: DragEvent) {
    event.preventDefault()
    if (event.dataTransfer.types.includes('Files')) {
      if (!dragging) context.closeMenu()
      event.dataTransfer.dropEffect = 'copy'
      setDragging(true)
    }
  }

  function onDragLeave(event: DragEvent) {
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return
    setDragging(false)
  }

  async function onDrop(event: DragEvent) {
    event.preventDefault()
    setDragging(false)
    setMessage('')
    try {
      await Promise.all(Array.from(event.dataTransfer.files, file => window.dock.addFile(file)))
    } catch (error) {
      console.error(error)
      notify('Не вдалося додати файл')
    }
  }

  return { apps, launch, message, dragging, onDragOver, onDragLeave, onDrop, context }
}
