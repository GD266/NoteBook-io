import type { ReactNode } from 'react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

interface MenuItem {
  label: string
  icon?: ReactNode
  onSelect: () => void
  tone?: 'default' | 'danger'
  separatorBefore?: boolean
  shortcut?: string
}

interface ContextMenuProps {
  position: { x: number; y: number } | null
  items: MenuItem[]
  onClose: () => void
  label?: string
}

const VIEWPORT_MARGIN = 8

export function ContextMenu({
  position,
  items,
  onClose,
  label = 'Note actions',
}: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)
  const [coords, setCoords] = useState(position)

  useLayoutEffect(() => {
    if (!position) return
    const menu = menuRef.current
    if (!menu) {
      setCoords(position)
      return
    }

    const rect = menu.getBoundingClientRect()
    const maxLeft = Math.max(VIEWPORT_MARGIN, window.innerWidth - rect.width - VIEWPORT_MARGIN)
    const maxTop = Math.max(VIEWPORT_MARGIN, window.innerHeight - rect.height - VIEWPORT_MARGIN)
    const left = Math.min(Math.max(VIEWPORT_MARGIN, position.x), maxLeft)
    const preferredTop =
      position.y + rect.height > window.innerHeight - VIEWPORT_MARGIN
        ? position.y - rect.height
        : position.y
    const top = Math.min(Math.max(VIEWPORT_MARGIN, preferredTop), maxTop)

    setCoords({ x: left, y: top })
    menu.focus({ preventScroll: true })
  }, [position, items.length])

  useEffect(() => {
    if (!position) return

    const handlePointerDown = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose()
      }
    }
    const handleResize = () => onClose()
    const handleContextOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose()
      }
    }

    window.addEventListener('pointerdown', handlePointerDown, true)
    window.addEventListener('resize', handleResize)
    window.addEventListener('contextmenu', handleContextOutside, true)
    window.addEventListener('blur', handleResize)

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, true)
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('contextmenu', handleContextOutside, true)
      window.removeEventListener('blur', handleResize)
    }
  }, [onClose, position])

  if (!position) return null

  const focusItem = (direction: 1 | -1) => {
    const menu = menuRef.current
    if (!menu) return

    const buttons = Array.from(menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'))
    if (!buttons.length) return

    const currentIndex = buttons.indexOf(document.activeElement as HTMLButtonElement)
    const nextIndex =
      currentIndex === -1
        ? direction === 1
          ? 0
          : buttons.length - 1
        : (currentIndex + direction + buttons.length) % buttons.length
    buttons[nextIndex].focus({ preventScroll: true })
  }

  return createPortal(
    <div
      ref={menuRef}
      className="context-menu"
      role="menu"
      aria-label={label}
      tabIndex={-1}
      style={{ left: coords?.x ?? position.x, top: coords?.y ?? position.y }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowDown') {
          event.preventDefault()
          focusItem(1)
        } else if (event.key === 'ArrowUp') {
          event.preventDefault()
          focusItem(-1)
        } else if (event.key === 'Home') {
          event.preventDefault()
          menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus()
        } else if (event.key === 'End') {
          event.preventDefault()
          const buttons = menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')
          buttons?.[buttons.length - 1]?.focus()
        } else if (event.key === 'Escape' || event.key === 'Tab') {
          event.preventDefault()
          event.stopPropagation()
          onClose()
        }
      }}
      onContextMenu={(event) => event.preventDefault()}
    >
      {items.map((item) => (
        <div key={item.label} className="context-menu-entry">
          {item.separatorBefore ? (
            <div className="context-menu-separator" role="separator" />
          ) : null}
          <button
            type="button"
            role="menuitem"
            className="context-menu-item"
            data-tone={item.tone ?? 'default'}
            onClick={() => {
              onClose()
              item.onSelect()
            }}
          >
            {item.icon ? (
              <span className="context-menu-icon" aria-hidden="true">
                {item.icon}
              </span>
            ) : null}
            <span className="context-menu-label">{item.label}</span>
            {item.shortcut ? (
              <span className="context-menu-shortcut">{item.shortcut}</span>
            ) : null}
          </button>
        </div>
      ))}
    </div>,
    document.body,
  )
}
