import { useMemo, useState, type PointerEvent } from 'react'
import { searchProgress, type ModelRunDetail } from '../data/api'
import { fixed } from '../data/scores'
import { searchScores } from '../data/search'

const W = 1000
const H = 240

const label = (value: number) => String(Number(value.toPrecision(3)))

/** Every run of the search as a dot, with a line for the best so far. */
export function ScoreChart({ run }: { run: ModelRunDetail }) {
  const { scores } = run
  const from = searchProgress(run)?.scores_from ?? 0
  const data = useMemo(() => searchScores(scores ?? [], from), [scores, from])
  const [at, setAt] = useState<number | null>(null)
  if (!data) return null

  const { values, best, bestAt, top, bottom, failed } = data
  const n = values.length
  const x = (i: number) => ((i + 0.5) / n) * W
  const y = (v: number) => 8 + (1 - (Math.min(v, top) - bottom) / (top - bottom)) * (H - 16)
  const dots = values.map((v, i) => (v === null ? '' : `M${x(i).toFixed(1)},${y(v).toFixed(1)}h0`))
  let line = ''
  best.forEach((v, i) => {
    if (v !== null) line += line ? `H${x(i).toFixed(1)}V${y(v).toFixed(1)}` : `M${x(i)},${y(v)}`
  })
  const read = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const i = Math.floor(((event.clientX - box.left) / box.width) * n)
    setAt(Math.min(n - 1, Math.max(0, i)))
  }
  const shown = at === null ? null : (scores?.[from + at] ?? null)
  const first = from + 1
  return (
    <figure className="score-chart">
      <p className="score-reading">
        {at !== null && shown ? (
          <>
            Run {first + at}:{' '}
            {shown[0] === null
              ? 'no result'
              : `${label(shown[0])}, AM ${fixed(shown[1], 2)}${shown[0] > top ? ' (above the chart)' : ''}`}
          </>
        ) : (
          <>
            Best: run {first + bestAt}, {label(best[bestAt] ?? 0)}
          </>
        )}
      </p>
      <div className="score-plot">
        <span className="score-y" aria-hidden="true">
          <span>{label(top)}</span>
          <span>{label(bottom)}</span>
        </span>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={`Value of each run, from ${first} to ${from + n}. The best is run ${first + bestAt}, with ${label(best[bestAt] ?? 0)}.`}
          onPointerMove={read}
          onPointerDown={read}
          onPointerLeave={() => setAt(null)}
        >
          <path d={dots.join('')} className="dots" />
          <path d={line} className="best-line" />
          {at !== null && <line x1={x(at)} x2={x(at)} y1={0} y2={H} className="cursor" />}
        </svg>
      </div>
      <p className="score-x" aria-hidden="true">
        <span>Run {first}</span>
        <span>Run {from + n}</span>
      </p>
      <p className="muted">
        {data.above > 0 &&
          'Dots at the top edge are runs with a higher value than the chart shows. '}
        {failed > 0 && `${failed} ${failed === 1 ? 'run' : 'runs'} gave no result. `}
        {from > 0 &&
          `The first ${from} runs are not drawn: they prepared the Box–Cox transformation, and their values do not compare with these.`}
      </p>
    </figure>
  )
}
