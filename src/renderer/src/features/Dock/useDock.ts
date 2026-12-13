import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react'
import type { DockApp, DockProfile } from '../../../../shared/ipc'
import { apps as defaults } from './constants'
import { useDockMenu } from './useDockMenu'

export function useDock() {
  const [{ entries, autoHide }, setProfile] = useState<DockProfile>({ entries: [], autoHide: true })
  const [running, setRunning] = useState<string[]>([])
  const [dragging, setDragging] = useState(false)
  const draggedId = useRef<string | null>(null)
  const [overTrash, setOverTrash] = useState(false)
  const [message, setMessage] = useState('')
  const timer = useRef<number | undefined>(undefined)
  const apps = entries.flatMap<DockApp>(entry =>
    typeof entry === 'string' ? defaults.filter(app => app.id === entry) : [entry]
  )

  const context = useDockMenu(entries.includes('start'), autoHide)

  useEffect(() => {
    let active = true
    async function refresh() {
      try {
        const ids = await window.dock.runningApps()
        if (active) setRunning(previous =>
          previous.length === ids.length && ids.every((id, i) => previous[i] === id) ? previous : ids
        )
      } catch (error) {
        console.error('Cannot check running applications', error)
      }
    }
    void refresh()
    const interval = window.setInterval(refresh, 1000)
    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [])

  const notify = useCallback((text: string) => {
    window.clearTimeout(timer.current)
    setMessage(text)
    timer.current = window.setTimeout(() => setMessage(''), 3000)
  }, [])

  useEffect(() => {
    const unsubscribe = window.dock.subscribe(setProfile, notify)
    window.dock.profile().then(setProfile).catch(() => notify('Список недоступний'))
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

  function onDragStart(event: DragEvent, id: string) {
    context.closeMenu()
    draggedId.current = id
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('application/x-dock-shortcut', id)
  }

  function onDragEnd() {
    draggedId.current = null
    setOverTrash(false)
  }

  function onDragOver(event: DragEvent) {
    event.preventDefault()
    const trash = event.target instanceof Element && Boolean(event.target.closest('.trash'))
    if (draggedId.current || trash) {
      const canRemove = Boolean(draggedId.current) && trash
      event.dataTransfer.dropEffect = canRemove ? 'move' : 'none'
      setOverTrash(canRemove)
      setDragging(false)
      return
    }
    if (event.dataTransfer.types.includes('Files')) {
      if (!dragging) context.closeMenu()
      event.dataTransfer.dropEffect = 'copy'
      setDragging(true)
    }
  }

  function onDragLeave(event: DragEvent) {
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return
    setOverTrash(false)
    setDragging(false)
  }

  async function onDrop(event: DragEvent) {
    event.preventDefault()
    setDragging(false)
    const id = draggedId.current
    onDragEnd()
    if (event.target instanceof Element && event.target.closest('.trash')) {
      if (id && event.dataTransfer.getData('application/x-dock-shortcut') === id) {
        window.dock.menuAction('remove', id)
      }
      return
    }
    if (id) return
    setMessage('')
    try {
      await Promise.all(Array.from(event.dataTransfer.files, file => window.dock.addFile(file)))
    } catch (error) {
      console.error(error)
      notify('Не вдалося додати файл')
    }
  }

  return {
    apps, running, launch, message, dragging, context, overTrash,
    onDragStart, onDragEnd, onDragOver, onDragLeave, onDrop,
  }
}
