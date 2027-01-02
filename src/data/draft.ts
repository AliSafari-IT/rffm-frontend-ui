/** What is in an experiment that is not saved yet. It stays in this browser until it is saved. */
import { useState } from 'react'

export interface Draft {
  /** Jobs that made something for this experiment. */
  added: string[]
  /** What was taken out again. */
  removed: string[]
  /** The names as people wrote them, by the name of the folder. */
  titles: Record<string, string>
}
const EMPTY: Draft = { added: [], removed: [], titles: {} }

function stored(key: string): Draft {
  try {
    const found: unknown = JSON.parse(sessionStorage.getItem(key) ?? '{}')
    return { ...EMPTY, ...(found as Partial<Draft>) }
  } catch {
    return EMPTY
  }
}

export function useDraft(key: string) {
  const [draft, setDraft] = useState(() => stored(key))
  const change = (next: (before: Draft) => Draft) =>
    setDraft((before) => {
      const after = next(before)
      try {
        sessionStorage.setItem(key, JSON.stringify(after))
      } catch {
        // It works without, until the page is loaded again.
      }
      return after
    })
  const clear = () => {
    try {
      sessionStorage.removeItem(key)
    } catch {
      // Nothing was kept.
    }
  }
  return { draft, change, clear }
}
