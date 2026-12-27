import { linePath, maxOf } from './chartMath'
import example from '../data/heroExample.json'

/*
 * The picture under the title of the home page: rain hangs from the top, the river answers below.
 *
 * heroExample.json holds two years of daily values at the outlet of the invented basin of
 * rffm_wetspa.synthetic, taken from a results file (`rffm-wetspa bundle`). They are not results
 * of a real river, so the picture shows no numbers and its caption says that it is invented.
 */

const W = 1000
const H = 300
const RAIN_H = 95 // height of the heaviest rain
const FLOW_TOP = 70
const FLOW_H = H - FLOW_TOP - 6

const { rain, observed, modelled } = example
const n = rain.length
const x = (i: number) => (i / (n - 1)) * W
const flowMax = maxOf([observed, modelled])
const y = (v: number) => FLOW_TOP + FLOW_H * (1 - v / flowMax)

const rainMax = maxOf([rain])
const rainPath = rain
  .map((v, i) => (v > 0 ? `M${x(i).toFixed(1)},0v${((v / rainMax) * RAIN_H).toFixed(1)}` : ''))
  .join('')
const observedPath = linePath(observed, x, y)
const modelledPath = linePath(modelled, x, y)

export function HeroHydrograph() {
  return (
    <figure className="hero-flow">
      <div className="hero-flow-window">
        {/* Stretched to the width of the window; the lines keep their thickness. */}
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          role="img"
          aria-label="Hydrograph of an invented basin: after each heavy rain the river flow rises quickly and falls slowly, and the modelled flow follows the observed flow."
        >
          <path className="hero-flow-rain" d={rainPath} />
          <path className="hero-flow-water" d={`${modelledPath}L${W},${H}L0,${H}Z`} />
          <path className="hero-flow-observed" d={observedPath} />
          <path className="hero-flow-modelled" d={modelledPath} />
        </svg>
      </div>
      <figcaption className="hero-flow-caption">
        <ul>
          <li className="hero-flow-key-rain">Rain</li>
          <li className="hero-flow-key-observed">Observed flow</li>
          <li className="hero-flow-key-modelled">Modelled flow</li>
        </ul>
        <p>Example with an invented basin, daily values</p>
      </figcaption>
    </figure>
  )
}
