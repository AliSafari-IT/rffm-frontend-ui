import { useEffect, useState } from 'react'

/** The time, a new one every ten seconds while something goes on. */
export function useNow(going: boolean): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!going) return
    const timer = setInterval(() => setNow(Date.now()), 10_000)
    return () => clearInterval(timer)
  }, [going])
  return now
}
