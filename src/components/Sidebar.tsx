import type { RefObject } from 'react'
import { memo, useMemo } from 'react'
import {
  ChevronRight,
  Feather,
  Lock,
  MoreHorizontal,
  PanelLeftClose,
  Plus,
  Search,
  Settings2,
  Star,
  X,
} from 'lucide-react'
import type { Note } from '../types'
import { htmlToPlainText } from '../lib/text'
import {
  cn,
  formatFullTimestamp,
  formatRelativeTime,
  formatShortcut,
  noteTitle,
  pluralize,
} from '../lib/utils'

interface SidebarProps {
  notes: Note[]
  activeNoteId: string | null
  query: string
  now: number
  isCompact: boolean
  searchInputRef: RefObject<HTMLInputElement | null>
  onQueryChange: (query: string) => void
  onCreateNote: () => void
  onSelectNote: (id: string) => void
  onToggleFavorite: (id: string) => void
  onOpenNoteMenu: (noteId: string, x: number, y: number) => void
  onOpenSettings: () => void
  onCollapse: () => void
}

interface NoteItemProps {
  id: string
  title: string
  favorite: boolean
  updatedAt: number
  active: boolean
  now: number
  onSelect: (id: string) => void
  onToggleFavorite: (id: string) => void
  onOpenNoteMenu: (noteId: string, x: number, y: number) => void
}

const NoteItem = memo(function NoteItem({
  id,
  title,
  favorite,
  updatedAt,
  active,
  now,
  onSelect,
  onToggleFavorite,
  onOpenNoteMenu,
}: NoteItemProps) {
  const displayTitle = title.trim() || 'Untitled note'
  const edited = formatRelativeTime(updatedAt, now)

  return (
    <div
      className={cn('note-item', active && 'is-active')}
      onContextMenu={(event) => {
        event.preventDefault()
        onOpenNoteMenu(id, event.clientX, event.clientY)
      }}
    >
      <button
        type="button"
        className="note-item-main"
        onClick={() => onSelect(id)}
        onKeyDown={(event) => {
          if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
            event.preventDefault()
            const rect = event.currentTarget.getBoundingClientRect()
            onOpenNoteMenu(id, rect.left + 16, rect.bottom + 4)
          }
        }}
        aria-current={active ? 'true' : undefined}
        title={`${displayTitle} — edited ${formatFullTimestamp(updatedAt)}`}
      >
        <span
          className={cn('note-item-title', !title.trim() && 'is-placeholder')}
        >
          {displayTitle}
        </span>
        <span className="note-item-meta">
          <time dateTime={new Date(updatedAt).toISOString()}>{edited}</time>
        </span>
      </button>

      <div className="note-item-actions">
        <button
          type="button"
          className={cn('note-item-icon', favorite && 'is-favorite')}
          onClick={() => onToggleFavorite(id)}
          aria-label={favorite ? `Remove ${displayTitle} from favorites` : `Add ${displayTitle} to favorites`}
          aria-pressed={favorite}
          title={favorite ? 'Remove from favorites' : 'Add to favorites'}
        >
          <Star size={13} strokeWidth={1.9} fill={favorite ? 'currentColor' : 'none'} />
        </button>
        <button
          type="button"
          className="note-item-icon note-item-more"
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect()
            onOpenNoteMenu(id, rect.right - 4, rect.bottom + 4)
          }}
          aria-label={`More actions for ${displayTitle}`}
          title="More actions"
        >
          <MoreHorizontal size={15} strokeWidth={1.9} />
        </button>
      </div>
    </div>
  )
})

const LogoMark = memo(function LogoMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <Feather size={17} strokeWidth={1.8} />
    </span>
  )
})

function sidebarPropsEqual(prev: SidebarProps, next: SidebarProps): boolean {
  if (
    prev.activeNoteId !== next.activeNoteId ||
    prev.query !== next.query ||
    prev.now !== next.now ||
    prev.isCompact !== next.isCompact ||
    prev.searchInputRef !== next.searchInputRef ||
    prev.onQueryChange !== next.onQueryChange ||
    prev.onCreateNote !== next.onCreateNote ||
    prev.onSelectNote !== next.onSelectNote ||
    prev.onToggleFavorite !== next.onToggleFavorite ||
    prev.onOpenNoteMenu !== next.onOpenNoteMenu ||
    prev.onOpenSettings !== next.onOpenSettings ||
    prev.onCollapse !== next.onCollapse
  ) {
    return false
  }

  if (prev.notes.length !== next.notes.length) return false
  const searching = next.query.trim().length > 0

  for (let index = 0; index < prev.notes.length; index += 1) {
    const before = prev.notes[index]
    const after = next.notes[index]
    if (
      before.id !== after.id ||
      before.title !== after.title ||
      before.favorite !== after.favorite ||
      formatRelativeTime(before.updatedAt, prev.now) !==
        formatRelativeTime(after.updatedAt, next.now)
    ) {
      return false
    }
    if (searching && before.content !== after.content) return false
  }

  return true
}

export const Sidebar = memo(function Sidebar({
  notes,
  activeNoteId,
  query,
  now,
  isCompact,
  searchInputRef,
  onQueryChange,
  onCreateNote,
  onSelectNote,
  onToggleFavorite,
  onOpenNoteMenu,
  onOpenSettings,
  onCollapse,
}: SidebarProps) {
  const normalizedQuery = query.trim().toLowerCase()

  const searchResults = useMemo(() => {
    if (!normalizedQuery) return null
    return notes.filter((note) => {
      if (noteTitle(note).toLowerCase().includes(normalizedQuery)) return true
      return htmlToPlainText(note.content).toLowerCase().includes(normalizedQuery)
    })
  }, [normalizedQuery, notes])

  const favorites = useMemo(() => notes.filter((note) => note.favorite), [notes])
  const recent = useMemo(() => notes.filter((note) => !note.favorite), [notes])

  const renderNote = (note: Note) => (
    <NoteItem
      key={note.id}
      id={note.id}
      title={note.title}
      favorite={note.favorite}
      updatedAt={note.updatedAt}
      active={note.id === activeNoteId}
      now={now}
      onSelect={onSelectNote}
      onToggleFavorite={onToggleFavorite}
      onOpenNoteMenu={onOpenNoteMenu}
    />
  )

  return (
    <aside className="sidebar glass-panel" aria-label="Notes sidebar">
      <div className="sidebar-head">
        <div className="brand">
          <LogoMark />
          <div className="brand-copy">
            <span className="brand-name">
              Notebook<span>.io</span>
            </span>
            <span className="brand-tagline">Writing workspace</span>
          </div>
        </div>
        <button
          type="button"
          className="sidebar-collapse-button"
          title={isCompact ? 'Close sidebar' : 'Collapse sidebar'}
          aria-label={isCompact ? 'Close sidebar' : 'Collapse sidebar'}
          onClick={onCollapse}
        >
          {isCompact ? (
            <X size={16} strokeWidth={1.9} />
          ) : (
            <PanelLeftClose size={16} strokeWidth={1.8} />
          )}
        </button>
      </div>

      <div className="sidebar-top">
        <button type="button" className="new-note-button" onClick={onCreateNote}>
          <span className="new-note-icon" aria-hidden="true">
            <Plus size={16} strokeWidth={2.1} />
          </span>
          <span className="new-note-label">New note</span>
          <kbd className="new-note-shortcut">{formatShortcut('N', { alt: true })}</kbd>
        </button>

        <div className="search-box" data-active={query.length > 0}>
          <Search className="search-icon" size={15} strokeWidth={1.9} aria-hidden="true" />
          <input
            ref={searchInputRef}
            type="search"
            className="search-input"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && query) {
                event.preventDefault()
                onQueryChange('')
                event.currentTarget.blur()
              }
            }}
            placeholder="Search notes…"
            aria-label="Search notes"
            autoComplete="off"
            spellCheck={false}
          />
          {query ? (
            <button
              type="button"
              className="search-clear"
              aria-label="Clear search"
              onClick={() => onQueryChange('')}
            >
              <X size={13} strokeWidth={2} />
            </button>
          ) : (
            <kbd className="search-shortcut" aria-hidden="true">
              {formatShortcut('K')}
            </kbd>
          )}
        </div>
      </div>

      <div className="sidebar-scroll scroll-area">
        {searchResults ? (
          <section className="note-section" aria-label="Search results">
            <div className="note-section-head">
              <span className="note-section-title">Results</span>
              <span className="note-section-count">{searchResults.length}</span>
            </div>
            {searchResults.length > 0 ? (
              <div className="note-list">{searchResults.map(renderNote)}</div>
            ) : (
              <div className="sidebar-empty">
                <span className="sidebar-empty-mark" aria-hidden="true">
                  <Search size={18} strokeWidth={1.7} />
                </span>
                <p className="sidebar-empty-title">No notes found</p>
                <p className="sidebar-empty-copy">
                  Nothing matches “{query.trim()}”. Try another word.
                </p>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => onQueryChange('')}
                >
                  Clear search
                </button>
              </div>
            )}
          </section>
        ) : notes.length === 0 ? (
          <div className="sidebar-empty sidebar-empty-initial">
            <span className="sidebar-empty-mark" aria-hidden="true">
              <Feather size={19} strokeWidth={1.6} />
            </span>
            <p className="sidebar-empty-title">A blank shelf</p>
            <p className="sidebar-empty-copy">
              Notes you create will gather here, saved only on this device.
            </p>
            <button type="button" className="text-button" onClick={onCreateNote}>
              <Plus size={13} strokeWidth={2} />
              Create a note
            </button>
          </div>
        ) : (
          <>
            {favorites.length > 0 ? (
              <section className="note-section" aria-label="Favorite notes">
                <div className="note-section-head">
                  <span className="note-section-title">
                    <Star size={11} strokeWidth={2} fill="currentColor" aria-hidden="true" />
                    Favorites
                  </span>
                  <span className="note-section-count">{favorites.length}</span>
                </div>
                <div className="note-list">{favorites.map(renderNote)}</div>
              </section>
            ) : null}

            {recent.length > 0 ? (
              <section className="note-section" aria-label="Recent notes">
                <div className="note-section-head">
                  <span className="note-section-title">Recent</span>
                  <span className="note-section-count">{recent.length}</span>
                </div>
                <div className="note-list">{recent.map(renderNote)}</div>
              </section>
            ) : null}
          </>
        )}
      </div>

      <footer className="sidebar-footer">
        <div className="sidebar-storage">
          <Lock size={11} strokeWidth={2} aria-hidden="true" />
          <span>
            {notes.length} {pluralize(notes.length, 'note')} · stored locally
          </span>
        </div>
        <button
          type="button"
          className="sidebar-settings-button"
          onClick={onOpenSettings}
        >
          <span className="sidebar-settings-icon" aria-hidden="true">
            <Settings2 size={16} strokeWidth={1.8} />
          </span>
          <span className="sidebar-settings-copy">
            <span className="sidebar-settings-title">Settings</span>
            <span className="sidebar-settings-subtitle">
              Appearance, editor &amp; data
            </span>
          </span>
          <ChevronRight
            className="sidebar-settings-hint"
            size={15}
            strokeWidth={1.8}
            aria-hidden="true"
          />
        </button>
      </footer>
    </aside>
  )
}, sidebarPropsEqual)
