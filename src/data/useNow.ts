import { useEffect, useState } from 'react'

/** The time, a new one every ten seconds (or `every` ms) while something goes on. */
export function useNow(going: boolean, every = 10_000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!going) return
    const timer = setInterval(() => setNow(Date.now()), every)
    return () => clearInterval(timer)
  }, [going, every])
  return now
}
