import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import type { MenuAction } from '../../../../shared/ipc'
import { menuItems } from './constants'

export function useDockMenu(hasStart: boolean, autoHide: boolean) {
  const menu = useRef<HTMLDivElement>(null)
  const [target, setTarget] = useState<string>()
  const items = menuItems.filter(({ action }) => {
    if (action === 'remove') return Boolean(target)
    if (action === 'start') return !hasStart
    return true
  }).map(item => ({
    ...item,
    checked: item.action === 'autoHide' ? autoHide : undefined,
  }))

  function closeMenu() {
    menu.current?.hidePopover()
  }

  useEffect(() => {
    window.addEventListener('blur', closeMenu)
    return () => window.removeEventListener('blur', closeMenu)
  }, [])

  function openMenu(event: MouseEvent<HTMLElement>) {
    event.preventDefault()
    const popup = menu.current
    if (!popup || !(event.target instanceof Element)) return
    const button = event.target.closest('button')
    const bounds = (button ?? event.currentTarget).getBoundingClientRect()
    setTarget(button?.dataset.appId)
    popup.style.setProperty('--origin', (bounds.left + bounds.width / 2) + 'px')
    popup.showPopover()
  }

  function onToggle() {
    const open = Boolean(menu.current?.matches(':popover-open'))
    window.dock.menuOpen(open)
    if (open) menu.current?.querySelector('button')?.focus()
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    const buttons = Array.from(event.currentTarget.querySelectorAll('button'))
    const index = buttons.findIndex(button => button === document.activeElement)
    let next: number
    switch (event.key) {
      case 'ArrowDown': next = (index + 1) % buttons.length; break
      case 'ArrowUp': next = (index + buttons.length - 1) % buttons.length; break
      case 'Home': next = 0; break
      case 'End': next = buttons.length - 1; break
      case 'Tab': closeMenu(); return
      default: return
    }
    event.preventDefault()
    buttons[next].focus()
  }

  function select(action: MenuAction) {
    closeMenu()
    window.dock.menuAction(action, target)
  }

  return { menu, openMenu, closeMenu, onToggle, navigate, select, items }
}
