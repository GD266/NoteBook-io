import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

interface HistoryState {
  entries: string[]
  index: number
}

const MAX_HISTORY = 50

/**
 * Tracks the notes visited in this session so the top bar can offer
 * browser-style back and forward navigation. Deleted notes are skipped.
 */
export function useNoteHistory(
  initialNoteId: string | null,
  selectNote: (id: string) => void,
  noteIds: Set<string>,
) {
  const [state, setState] = useState<HistoryState>(() => ({
    entries: initialNoteId ? [initialNoteId] : [],
    index: initialNoteId ? 0 : -1,
  }))
  const stateRef = useRef(state)
  const noteIdsRef = useRef(noteIds)

  useEffect(() => {
    noteIdsRef.current = noteIds
  }, [noteIds])

  const commit = useCallback((next: HistoryState) => {
    stateRef.current = next
    setState(next)
  }, [])

  const push = useCallback(
    (id: string) => {
      const { entries, index } = stateRef.current
      if (entries[index] === id) return

      const nextEntries = [...entries.slice(0, index + 1), id]
      if (nextEntries.length > MAX_HISTORY) {
        nextEntries.splice(0, nextEntries.length - MAX_HISTORY)
      }
      commit({ entries: nextEntries, index: nextEntries.length - 1 })
    },
    [commit],
  )

  const remove = useCallback(
    (id: string) => {
      const { entries, index } = stateRef.current
      if (!entries.includes(id)) return

      const currentId = entries[index]
      const nextEntries = entries.filter((entry) => entry !== id)
      let nextIndex = -1

      if (nextEntries.length > 0) {
        if (currentId === id) {
          nextIndex = Math.max(0, Math.min(index - 1, nextEntries.length - 1))
        } else {
          const removedBefore = entries
            .slice(0, index)
            .filter((entry) => entry === id).length
          nextIndex = index - removedBefore
        }
      }

      commit({ entries: nextEntries, index: nextIndex })
    },
    [commit],
  )

  const goBack = useCallback(() => {
    const { entries, index } = stateRef.current
    for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
      const id = entries[cursor]
      if (noteIdsRef.current.has(id)) {
        commit({ entries, index: cursor })
        selectNote(id)
        return
      }
    }
  }, [commit, selectNote])

  const goForward = useCallback(() => {
    const { entries, index } = stateRef.current
    for (let cursor = index + 1; cursor < entries.length; cursor += 1) {
      const id = entries[cursor]
      if (noteIdsRef.current.has(id)) {
        commit({ entries, index: cursor })
        selectNote(id)
        return
      }
    }
  }, [commit, selectNote])

  const canGoBack = useMemo(() => {
    for (let cursor = state.index - 1; cursor >= 0; cursor -= 1) {
      if (noteIds.has(state.entries[cursor])) return true
    }
    return false
  }, [noteIds, state])

  const canGoForward = useMemo(() => {
    for (let cursor = state.index + 1; cursor < state.entries.length; cursor += 1) {
      if (noteIds.has(state.entries[cursor])) return true
    }
    return false
  }, [noteIds, state])

  return { canGoBack, canGoForward, push, remove, goBack, goForward }
}
