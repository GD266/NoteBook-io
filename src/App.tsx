import { isTauri } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Copy, Download, FileText, Pencil, Star, Trash2 } from 'lucide-react'
import { useNotebook } from './hooks/useNotebook'
import { useMediaQuery } from './hooks/useMediaQuery'
import { useNoteHistory } from './hooks/useNoteHistory'
import { useNow } from './hooks/useNow'
import { useToasts } from './hooks/useToasts'
import { readTextFile, takePendingTextFiles } from './lib/files'
import { htmlToPlainText, plainTextToHtml } from './lib/text'
import { DEFAULT_SETTINGS, estimateStorageBytes } from './lib/storage'
import {
  copyNoteToClipboard,
  downloadNoteAsText,
  isMacPlatform,
  noteTitle,
} from './lib/utils'
import type { Note } from './types'
import { TopBar } from './components/TopBar'
import { Sidebar } from './components/Sidebar'
import { Editor } from './components/Editor'
import { EmptyState } from './components/EmptyState'
import { Dialog } from './components/Dialog'
import { ContextMenu } from './components/ContextMenu'
import { ToastRegion } from './components/ToastRegion'
import { SettingsDialog } from './components/SettingsDialog'
import { ShortcutsDialog } from './components/ShortcutsDialog'

function NotebookApp() {
  const {
    notes,
    activeNote,
    activeNoteId,
    settings,
    saveStatus,
    lastSavedAt,
    saveError,
    createNote,
    importNote,
    selectNote,
    updateContent,
    updateTitle,
    deleteNote,
    toggleFavorite,
    updateSettings,
    flushSave,
  } = useNotebook()

  const now = useNow()
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)')
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const isCompact = !isDesktop

  const { toasts, pushToast, dismissToast } = useToasts()
  const searchInputRef = useRef<HTMLInputElement>(null)

  const [settingsOpen, setSettingsOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [focusTitleNoteId, setFocusTitleNoteId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [menu, setMenu] = useState<{ noteId: string; x: number; y: number } | null>(null)
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)

  const noteIds = useMemo(() => new Set(notes.map((note) => note.id)), [notes])
  const {
    canGoBack,
    canGoForward,
    push: pushHistory,
    remove: removeFromHistory,
    goBack,
    goForward,
  } = useNoteHistory(activeNoteId, selectNote, noteIds)

  const sidebarOpen = isCompact ? mobileSidebarOpen : !settings.sidebarCollapsed

  const toggleSidebar = useCallback(() => {
    if (isCompact) {
      setMobileSidebarOpen((open) => !open)
    } else {
      updateSettings({ sidebarCollapsed: !settings.sidebarCollapsed })
    }
  }, [isCompact, settings.sidebarCollapsed, updateSettings])

  const collapseSidebar = useCallback(() => {
    if (isCompact) {
      setMobileSidebarOpen(false)
    } else {
      updateSettings({ sidebarCollapsed: true })
    }
  }, [isCompact, updateSettings])

  const openPendingTextFiles = useCallback(async (): Promise<boolean> => {
    let paths: string[]
    try {
      paths = await takePendingTextFiles()
    } catch {
      return false
    }

    let opened = false
    for (const path of paths) {
      try {
        const file = await readTextFile(path)
        const id = importNote(file.name, plainTextToHtml(file.content))
        pushHistory(id)
        pushToast(`Opened “${file.name}” as a note`, 'success')
        opened = true
      } catch {
        // Silently ignore files that cannot be opened.
      }
    }

    return opened
  }, [importNote, pushHistory, pushToast])

  const resolvedTheme =
    settings.theme === 'system' ? (prefersDark ? 'dark' : 'light') : settings.theme
  const dialogOpen = settingsOpen || shortcutsOpen || Boolean(pendingDeleteId)
  const autoFocusTitle = Boolean(
    activeNote && focusTitleNoteId === activeNote.id,
  )

  const storageBytes = useMemo(
    () => (settingsOpen ? estimateStorageBytes(notes) : 0),
    [settingsOpen, notes],
  )

  const pendingDeleteNote = pendingDeleteId
    ? (notes.find((note) => note.id === pendingDeleteId) ?? null)
    : null

  useEffect(() => {
    let disposed = false
    let unlisten: (() => void) | undefined

    const handleOpenRequest = () => {
      void openPendingTextFiles()
    }

    const prepareStartup = async () => {
      if (isTauri()) {
        try {
          unlisten = await listen('open-text-file', handleOpenRequest)
        } catch {
          // The desktop event bridge is unavailable; startup files still work.
        }
      }

      if (disposed) {
        unlisten?.()
        return
      }

      // Files handed over by the OS open as soon as the app mounts.
      await openPendingTextFiles()
    }

    void prepareStartup()

    return () => {
      disposed = true
      unlisten?.()
    }
  }, [openPendingTextFiles])

  const appliedThemeRef = useRef(resolvedTheme)

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = resolvedTheme
    root.style.colorScheme = resolvedTheme
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (meta) meta.content = resolvedTheme === 'dark' ? '#08090c' : '#eef0f4'

    let themeTimer: number | undefined
    if (appliedThemeRef.current !== resolvedTheme) {
      appliedThemeRef.current = resolvedTheme
      root.classList.add('theme-transition')
      themeTimer = window.setTimeout(() => {
        root.classList.remove('theme-transition')
      }, 420)
    }

    if (isTauri()) {
      void getCurrentWindow().setTheme(resolvedTheme).catch(() => {
        // The web app is unaffected if the native window cannot update its title bar.
      })
    }

    return () => {
      if (themeTimer !== undefined) window.clearTimeout(themeTimer)
    }
  }, [resolvedTheme])

  const activeNoteHeading = activeNote ? noteTitle(activeNote) : null

  useEffect(() => {
    document.title = activeNoteHeading
      ? `${activeNoteHeading} — Notebook.io`
      : 'Notebook.io — A quiet place to write'
  }, [activeNoteHeading])

  useEffect(() => {
    if (saveError) pushToast(saveError, 'danger')
  }, [pushToast, saveError])

  const handleCreateNote = useCallback(() => {
    const id = createNote()
    pushHistory(id)
    setFocusTitleNoteId(id)
    setQuery('')
    setMobileSidebarOpen(false)
  }, [createNote, pushHistory])

  const handleSelectNote = useCallback(
    (id: string) => {
      selectNote(id)
      pushHistory(id)
      setFocusTitleNoteId(null)
      setMobileSidebarOpen(false)
    },
    [pushHistory, selectNote],
  )

  const handleRenameNote = useCallback(
    (id: string) => {
      handleSelectNote(id)
      setFocusTitleNoteId(id)
    },
    [handleSelectNote],
  )

  const handleGoBack = useCallback(() => {
    setMenu(null)
    setFocusTitleNoteId(null)
    goBack()
  }, [goBack])

  const handleGoForward = useCallback(() => {
    setMenu(null)
    setFocusTitleNoteId(null)
    goForward()
  }, [goForward])

  const handleTitleFocused = useCallback(() => {
    setFocusTitleNoteId(null)
  }, [])

  const handleToggleTheme = useCallback(() => {
    updateSettings({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' })
  }, [resolvedTheme, updateSettings])

  const handleToggleFavoriteActive = useCallback(() => {
    if (activeNoteId) toggleFavorite(activeNoteId)
  }, [activeNoteId, toggleFavorite])

  const handleCopyNote = useCallback(
    async (note: Note) => {
      if (!htmlToPlainText(note.content).trim()) {
        pushToast('Nothing to copy yet — this note is empty.')
        return
      }

      try {
        await copyNoteToClipboard(note)
        pushToast('Note copied to clipboard', 'success')
      } catch {
        pushToast('Clipboard access was blocked by this browser.', 'danger')
      }
    },
    [pushToast],
  )

  const handleDownloadNote = useCallback(
    (note: Note) => {
      if (!htmlToPlainText(note.content).trim()) {
        pushToast('Nothing to export yet — this note is empty.')
        return
      }

      try {
        const filename = downloadNoteAsText(note)
        pushToast(`Exported “${filename}”`, 'success')
      } catch {
        pushToast('The download was blocked by this browser.', 'danger')
      }
    },
    [pushToast],
  )

  const handleCopyActive = useCallback(() => {
    if (activeNote) void handleCopyNote(activeNote)
  }, [activeNote, handleCopyNote])

  const handleDownloadActive = useCallback(() => {
    if (activeNote) handleDownloadNote(activeNote)
  }, [activeNote, handleDownloadNote])

  const handleOpenSettings = useCallback(() => {
    setMobileSidebarOpen(false)
    setSettingsOpen(true)
  }, [])

  const handleOpenShortcuts = useCallback(() => {
    setShortcutsOpen(true)
  }, [])

  const handleOpenNoteMenu = useCallback((noteId: string, x: number, y: number) => {
    setMenu({ noteId, x, y })
  }, [])

  const closeMenu = useCallback(() => {
    setMenu(null)
  }, [])

  const handleConfirmDelete = useCallback(() => {
    if (!pendingDeleteId) return
    deleteNote(pendingDeleteId)
    removeFromHistory(pendingDeleteId)
    setPendingDeleteId(null)
    setMenu(null)
    pushToast('Note deleted')
  }, [deleteNote, pendingDeleteId, pushToast, removeFromHistory])

  const handleResetEditorPreferences = useCallback(() => {
    updateSettings({
      font: DEFAULT_SETTINGS.font,
      fontSize: DEFAULT_SETTINGS.fontSize,
      lineSpacing: DEFAULT_SETTINGS.lineSpacing,
      spellcheck: DEFAULT_SETTINGS.spellcheck,
    })
    pushToast('Editor preferences restored', 'success')
  }, [pushToast, updateSettings])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey
      const key = event.key.toLowerCase()

      if (event.key === 'Escape') {
        if (!dialogOpen && isCompact && mobileSidebarOpen) {
          setMobileSidebarOpen(false)
        }
        return
      }

      if (dialogOpen) return

      if (mod && !event.altKey && !event.shiftKey) {
        if (key === 's') {
          event.preventDefault()
          flushSave()
          return
        }

        if (key === 'k') {
          event.preventDefault()
          if (isCompact) setMobileSidebarOpen(true)
          window.setTimeout(() => {
            searchInputRef.current?.focus()
            searchInputRef.current?.select()
          }, isCompact ? 80 : 0)
          return
        }

        if (event.key === '\\') {
          event.preventDefault()
          toggleSidebar()
          return
        }

        if (event.key === '[' || event.key === ']') {
          event.preventDefault()
          if (event.key === '[') handleGoBack()
          else handleGoForward()
          return
        }
      }

      if (mod && event.altKey && !event.shiftKey && key === 'n') {
        event.preventDefault()
        if (!event.repeat) handleCreateNote()
        return
      }

      if (
        !mod &&
        event.altKey &&
        !event.shiftKey &&
        !isMacPlatform() &&
        (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
      ) {
        event.preventDefault()
        if (event.key === 'ArrowLeft') handleGoBack()
        else handleGoForward()
        return
      }

      if (mod && event.code === 'Slash' && !event.altKey) {
        event.preventDefault()
        handleOpenShortcuts()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    dialogOpen,
    flushSave,
    handleCreateNote,
    handleGoBack,
    handleGoForward,
    handleOpenShortcuts,
    isCompact,
    mobileSidebarOpen,
    toggleSidebar,
  ])

  const menuNote = menu
    ? (notes.find((note) => note.id === menu.noteId) ?? null)
    : null

  const contextMenuItems = menuNote
    ? [
        {
          label: 'Open note',
          icon: <FileText size={14} strokeWidth={1.8} />,
          onSelect: () => handleSelectNote(menuNote.id),
        },
        {
          label: menuNote.favorite ? 'Remove from favorites' : 'Add to favorites',
          icon: (
            <Star
              size={14}
              strokeWidth={1.8}
              fill={menuNote.favorite ? 'currentColor' : 'none'}
            />
          ),
          onSelect: () => toggleFavorite(menuNote.id),
        },
        {
          label: 'Rename',
          icon: <Pencil size={14} strokeWidth={1.8} />,
          onSelect: () => handleRenameNote(menuNote.id),
        },
        {
          label: 'Copy text',
          icon: <Copy size={14} strokeWidth={1.8} />,
          separatorBefore: true,
          onSelect: () => void handleCopyNote(menuNote),
        },
        {
          label: 'Export as .txt',
          icon: <Download size={14} strokeWidth={1.8} />,
          onSelect: () => handleDownloadNote(menuNote),
        },
        {
          label: 'Delete note',
          icon: <Trash2 size={14} strokeWidth={1.8} />,
          tone: 'danger' as const,
          separatorBefore: true,
          onSelect: () => setPendingDeleteId(menuNote.id),
        },
      ]
    : []

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <div className="app-backdrop" aria-hidden="true">
        <span className="ambient-orb orb-a" />
        <span className="ambient-orb orb-b" />
        <span className="ambient-orb orb-c" />
      </div>

      <div className="app-shell" data-sidebar={sidebarOpen ? 'open' : 'collapsed'}>
        {isCompact && sidebarOpen ? (
          <div className="sidebar-scrim" aria-hidden="true" onClick={collapseSidebar} />
        ) : null}

        <div
          className="sidebar-slot"
          data-collapsed={!sidebarOpen}
          inert={!sidebarOpen ? true : undefined}
        >
          <Sidebar
            notes={notes}
            activeNoteId={activeNote?.id ?? null}
            query={query}
            now={now}
            isCompact={isCompact}
            searchInputRef={searchInputRef}
            onQueryChange={setQuery}
            onCreateNote={handleCreateNote}
            onSelectNote={handleSelectNote}
            onToggleFavorite={toggleFavorite}
            onOpenNoteMenu={handleOpenNoteMenu}
            onOpenSettings={handleOpenSettings}
            onCollapse={collapseSidebar}
          />
        </div>

        <div className="workspace">
          <TopBar
            activeNoteId={activeNote?.id ?? null}
            activeTitle={activeNoteHeading}
            activeFavorite={Boolean(activeNote?.favorite)}
            saveStatus={saveStatus}
            saveError={saveError}
            lastSavedAt={lastSavedAt}
            resolvedTheme={resolvedTheme}
            canGoBack={canGoBack}
            canGoForward={canGoForward}
            sidebarOpen={sidebarOpen}
            onToggleSidebar={toggleSidebar}
            onGoBack={handleGoBack}
            onGoForward={handleGoForward}
            onToggleFavorite={handleToggleFavoriteActive}
            onToggleTheme={handleToggleTheme}
          />

          <main id="main-content" className="main-area" tabIndex={-1}>
            <section className="editor-panel glass-panel" aria-label="Notebook editor">
              {activeNote ? (
                <Editor
                  key={activeNote.id}
                  note={activeNote}
                  settings={settings}
                  now={now}
                  lastSavedAt={lastSavedAt}
                  saveStatus={saveStatus}
                  saveError={saveError}
                  autoFocusTitle={autoFocusTitle}
                  onTitleFocused={handleTitleFocused}
                  onTitleChange={updateTitle}
                  onContentChange={updateContent}
                  onFlush={flushSave}
                  onCopy={handleCopyActive}
                  onDownload={handleDownloadActive}
                  onOpenShortcuts={handleOpenShortcuts}
                />
              ) : (
                <EmptyState
                  hasNotes={notes.length > 0}
                  onCreateNote={handleCreateNote}
                  onOpenShortcuts={handleOpenShortcuts}
                />
              )}
            </section>
          </main>
        </div>
      </div>

      <ContextMenu
        position={menu ? { x: menu.x, y: menu.y } : null}
        items={contextMenuItems}
        onClose={closeMenu}
        label={menuNote ? `Actions for ${noteTitle(menuNote)}` : 'Note actions'}
      />

      <Dialog
        open={Boolean(pendingDeleteNote)}
        onClose={() => setPendingDeleteId(null)}
        title="Delete note?"
        description={
          pendingDeleteNote
            ? `“${noteTitle(pendingDeleteNote)}” will be permanently removed from this device.`
            : undefined
        }
        icon={<Trash2 size={19} strokeWidth={1.8} />}
        tone="danger"
        size="sm"
        footer={
          <>
            <button
              type="button"
              className="button-secondary button-small"
              data-autofocus
              onClick={() => setPendingDeleteId(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="button-danger button-small"
              onClick={handleConfirmDelete}
            >
              Delete note
            </button>
          </>
        }
      >
        <p className="confirm-copy">
          This can’t be undone. Copy or export the note first if you want to keep
          a copy.
        </p>
      </Dialog>

      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        noteCount={notes.length}
        storageBytes={storageBytes}
        saveError={saveError}
        onChange={updateSettings}
        onResetEditorPreferences={handleResetEditorPreferences}
      />

      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <ToastRegion toasts={toasts} onDismiss={dismissToast} />
    </>
  )
}

export default function App() {
  return <NotebookApp />
}
