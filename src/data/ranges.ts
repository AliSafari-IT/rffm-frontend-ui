/** Where a parameter value lies in its range. */

// Searched on a log scale (rffm_wetspa.parameters).
const LOG = new Set(['ki', 'kg', 'p_max', 'k_rough'])

export const isLog = (name: string) => LOG.has(name)

/** 0 at the lowest value and 1 at the highest. */
export function shareOfRange(value: number, [lower, upper]: [number, number], log: boolean) {
  const scale = log && lower > 0 && value > 0 ? Math.log : (v: number) => v
  const share = (scale(value) - scale(lower)) / (scale(upper) - scale(lower))
  return Math.min(1, Math.max(0, share))
}

/** Within 1 % of an end, a better value may lie outside the range. */
export function endOfRange(share: number): 'lowest' | 'highest' | null {
  if (share <= 0.01) return 'lowest'
  return share >= 0.99 ? 'highest' : null
}
