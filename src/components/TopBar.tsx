import { memo } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  FileText,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Star,
  Sun,
} from 'lucide-react'
import type { SaveStatus } from '../types'
import { cn, formatFullTimestamp } from '../lib/utils'
import { IconButton } from './IconButton'

interface TopBarProps {
  activeNoteId: string | null
  activeTitle: string | null
  activeFavorite: boolean
  saveStatus: SaveStatus
  saveError: string | null
  lastSavedAt: number | null
  resolvedTheme: 'dark' | 'light'
  canGoBack: boolean
  canGoForward: boolean
  sidebarOpen: boolean
  onToggleSidebar: () => void
  onGoBack: () => void
  onGoForward: () => void
  onToggleFavorite: () => void
  onToggleTheme: () => void
}

export const TopBar = memo(function TopBar({
  activeNoteId,
  activeTitle,
  activeFavorite,
  saveStatus,
  saveError,
  lastSavedAt,
  resolvedTheme,
  canGoBack,
  canGoForward,
  sidebarOpen,
  onToggleSidebar,
  onGoBack,
  onGoForward,
  onToggleFavorite,
  onToggleTheme,
}: TopBarProps) {
  const hasNote = activeNoteId !== null
  const label = !hasNote
    ? 'Local only'
    : saveStatus === 'saving'
      ? 'Saving'
      : saveStatus === 'error'
        ? 'Not saved'
        : 'Saved'

  const statusTitle = !hasNote
    ? 'Notes stay on this device. Nothing is uploaded.'
    : saveStatus === 'error'
      ? (saveError ?? 'Changes could not be saved on this device.')
      : saveStatus === 'saving'
        ? 'Saving changes on this device…'
        : lastSavedAt
          ? `Saved on this device at ${formatFullTimestamp(lastSavedAt)}`
          : 'All changes are saved on this device.'

  return (
    <header className="topbar glass-bar">
      <div className="topbar-left">
        <IconButton
          label={sidebarOpen ? 'Collapse sidebar' : 'Open sidebar'}
          tip={sidebarOpen ? 'Collapse sidebar' : 'Open sidebar'}
          onClick={onToggleSidebar}
        >
          {sidebarOpen ? (
            <PanelLeftClose size={17} strokeWidth={1.8} />
          ) : (
            <PanelLeftOpen size={17} strokeWidth={1.8} />
          )}
        </IconButton>

        <div className="nav-history" role="group" aria-label="Note history">
          <IconButton
            label="Back to previous note"
            tip="Back"
            disabled={!canGoBack}
            onClick={onGoBack}
          >
            <ArrowLeft size={17} strokeWidth={1.9} />
          </IconButton>
          <IconButton
            label="Forward to next note"
            tip="Forward"
            disabled={!canGoForward}
            onClick={onGoForward}
          >
            <ArrowRight size={17} strokeWidth={1.9} />
          </IconButton>
        </div>

        <span className="topbar-divider" aria-hidden="true" />

        <div className="topbar-note" title={activeTitle ?? 'No note open'}>
          <FileText className="topbar-note-icon" size={15} strokeWidth={1.8} aria-hidden="true" />
          <span
            className={cn('topbar-title', !activeTitle && 'is-placeholder')}
          >
            {activeTitle ?? 'No note open'}
          </span>
        </div>
      </div>

      <div className="topbar-right">
        {hasNote ? (
          <IconButton
            label={activeFavorite ? 'Remove from favorites' : 'Add to favorites'}
            tip={activeFavorite ? 'Remove from favorites' : 'Add to favorites'}
            className={cn('topbar-favorite', activeFavorite && 'is-favorite')}
            aria-pressed={activeFavorite}
            onClick={onToggleFavorite}
          >
            <Star
              size={16}
              strokeWidth={1.8}
              fill={activeFavorite ? 'currentColor' : 'none'}
            />
          </IconButton>
        ) : null}

        <div
          className="save-indicator"
          data-state={!hasNote ? 'local' : saveStatus}
          title={statusTitle}
          aria-label={`Save status: ${label}`}
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          <span className="save-dot" aria-hidden="true" />
          <span className="save-label">{label}</span>
        </div>

        <span className="topbar-divider" aria-hidden="true" />

        <IconButton
          label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          tip={resolvedTheme === 'dark' ? 'Light theme' : 'Dark theme'}
          onClick={onToggleTheme}
        >
          {resolvedTheme === 'dark' ? (
            <Sun size={17} strokeWidth={1.8} />
          ) : (
            <Moon size={17} strokeWidth={1.8} />
          )}
        </IconButton>
      </div>
    </header>
  )
})
