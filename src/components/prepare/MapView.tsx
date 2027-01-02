import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import {
  cellOf,
  classColours,
  DIRECTIONS,
  middleOf,
  paint,
  placeAt,
  RAMP,
  valueAt,
  valueText,
  type MapPreview,
} from '../../data/mapSteps'

/** How much of its colour an area keeps that is not chosen. */
const FADED = 0.18

/** The map as a picture of one pixel a cell. null: this browser cannot draw. */
function picture(map: MapPreview, chosen?: number[]): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas')
  canvas.width = map.width
  canvas.height = map.height
  const pen = canvas.getContext('2d')
  if (!pen) return null
  const colours = paint(map)
  if (chosen) {
    const strong = new Set(chosen)
    map.numbers.forEach((n, i) => {
      if (!strong.has(n)) colours[4 * i + 3]! *= FADED
    })
  }
  pen.putImageData(new ImageData(colours, map.width, map.height), 0, 0)
  return canvas
}

export function MapThumb({ map }: { map: MapPreview }) {
  const box = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const made = picture(map)
    if (made) box.current?.getContext('2d')?.drawImage(made, 0, 0)
  }, [map])
  return <canvas ref={box} className="map-thumb" width={map.width} height={map.height} />
}

/** What part of the map is in view: the cell in the middle, and how much larger than the whole. */
interface View {
  zoom: number
  column: number
  row: number
}

const MAX_ZOOM = 40
const ARROWS_FROM = 14
const HEIGHT = 0.72
const NO_MARKS: Mark[] = []

interface Mark {
  place: [number, number]
  name: string
}

interface Props {
  map: MapPreview
  /** Places to mark, on the ground. */
  marks?: Mark[]
  /** Lets somebody choose a place with a click. */
  onPick?: (place: [number, number]) => void
  /** Areas that keep their colour. The others fade. */
  chosen?: number[]
  /** What a value means, such as the name of a land cover. */
  nameOf?: (value: number) => string
}

/** One map to look at: zoom, move, and read the value under the pointer. */
export function MapView({ map, marks = NO_MARKS, onPick, chosen, nameOf }: Props) {
  const whole = { zoom: 1, column: map.width / 2, row: map.height / 2 }
  const [view, setView] = useState<View>(whole)
  const [width, setWidth] = useState(0)
  const [at, setAt] = useState<[column: number, row: number]>()
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const drag = useRef<{ x: number; y: number; view: View; moved: boolean }>(undefined)
  const strong = chosen?.join()
  const drawn = useMemo(
    () => picture(map, strong === undefined ? undefined : strong.split(',').map(Number)),
    [map, strong],
  )
  const textOf = (value: number | null) =>
    value !== null && nameOf ? nameOf(value) : valueText(map, value)

  const height = Math.max(280, Math.min(width * HEIGHT, 640))
  const size = Math.min(width / map.width, height / map.height) * view.zoom

  useEffect(() => {
    const element = box.current
    if (!element) return
    setWidth(element.clientWidth)
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(() => setWidth(element.clientWidth))
    watch.observe(element)
    return () => watch.disconnect()
  }, [])

  useEffect(() => {
    const pen = canvas.current?.getContext('2d')
    if (!pen || !drawn || !canvas.current || width === 0) return
    const sharp = window.devicePixelRatio || 1
    canvas.current.width = Math.round(width * sharp)
    canvas.current.height = Math.round(height * sharp)
    pen.setTransform(sharp, 0, 0, sharp, 0, 0)
    pen.clearRect(0, 0, width, height)
    // Whole cells when they are large; a small map of a large basin looks better smoothed.
    pen.imageSmoothingEnabled = size * sharp < 1
    const left = width / 2 - view.column * size
    const top = height / 2 - view.row * size
    pen.drawImage(drawn, left, top, map.width * size, map.height * size)
    if (map.kind === 'directions' && size >= ARROWS_FROM) arrows(pen, map, left, top, size)
    for (const { place } of marks) {
      const [column, row] = cellOf(map, place)
      ring(pen, left + column * size, top + row * size)
    }
    if (at) {
      pen.strokeStyle = '#17212b'
      pen.lineWidth = 1.5
      const side = Math.max(size, 7)
      pen.strokeRect(
        left + (at[0] + 0.5) * size - side / 2,
        top + (at[1] + 0.5) * size - side / 2,
        side,
        side,
      )
    }
  }, [drawn, map, marks, view, width, height, size, at])

  /** A point on the screen, counted in cells of the map. */
  const under = (event: { clientX: number; clientY: number }): [number, number] => {
    const { left, top } = canvas.current!.getBoundingClientRect()
    return [
      view.column + (event.clientX - left - width / 2) / size,
      view.row + (event.clientY - top - height / 2) / size,
    ]
  }
  const zoomTo = (factor: number, [column, row]: [number, number] = [view.column, view.row]) =>
    setView((before) => {
      const zoom = Math.min(MAX_ZOOM, Math.max(1, before.zoom * factor))
      if (zoom === 1) return whole
      const kept = before.zoom / zoom
      return {
        zoom,
        column: column + (before.column - column) * kept,
        row: row + (before.row - row) * kept,
      }
    })

  // React listens to the wheel passively, and then the page would zoom as well.
  const wheel = useRef<(event: WheelEvent) => void>(undefined)
  useEffect(() => {
    wheel.current = (event) => {
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()
      zoomTo(event.deltaY < 0 ? 1.25 : 0.8, under(event))
    }
  })
  useEffect(() => {
    const element = canvas.current
    const listen = (event: WheelEvent) => wheel.current?.(event)
    element?.addEventListener('wheel', listen, { passive: false })
    return () => element?.removeEventListener('wheel', listen)
  }, [])

  const down = (event: PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture?.(event.pointerId)
    drag.current = { x: event.clientX, y: event.clientY, view, moved: false }
  }
  const move = (event: PointerEvent<HTMLCanvasElement>) => {
    const from = drag.current
    if (from) {
      const [dx, dy] = [event.clientX - from.x, event.clientY - from.y]
      if (from.moved || Math.hypot(dx, dy) > 4) {
        from.moved = true
        if (from.view.zoom > 1) {
          setView({
            zoom: from.view.zoom,
            column: from.view.column - dx / size,
            row: from.view.row - dy / size,
          })
        }
        return
      }
    }
    const [column, row] = under(event)
    setAt([Math.floor(column), Math.floor(row)])
  }
  const up = (event: PointerEvent<HTMLCanvasElement>) => {
    const from = drag.current
    drag.current = undefined
    if (!from || from.moved) return
    const [column, row] = under(event)
    const cell: [number, number] = [Math.floor(column), Math.floor(row)]
    setAt(cell)
    if (onPick && valueAt(map, ...cell) !== null) onPick(rounded(placeAt(map, column, row)))
  }
  const key = (event: KeyboardEvent) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[
      event.key
    ]
    if (event.key === '+' || event.key === '=') zoomTo(1.5)
    else if (event.key === '-') zoomTo(1 / 1.5)
    else if (event.key === 'Enter' && at && onPick && valueAt(map, ...at) !== null) {
      onPick(rounded(placeAt(map, at[0] + 0.5, at[1] + 0.5)))
    } else if (step) {
      const far = event.shiftKey ? 10 : 1
      const [column, row] = at ?? [Math.floor(view.column), Math.floor(view.row)]
      const next: [number, number] = [
        Math.min(map.width - 1, Math.max(0, column + step[0]! * far)),
        Math.min(map.height - 1, Math.max(0, row + step[1]! * far)),
      ]
      setAt(next)
      if (view.zoom > 1) setView({ ...view, column: next[0], row: next[1] })
    } else return
    event.preventDefault()
  }

  const place = at && rounded(placeAt(map, at[0] + 0.5, at[1] + 0.5))
  return (
    <figure className="map-view">
      <div className="map-tools">
        <button type="button" className="button small" onClick={() => zoomTo(1.6)}>
          Zoom in
        </button>
        <button
          type="button"
          className="button small"
          disabled={view.zoom === 1}
          onClick={() => zoomTo(1 / 1.6)}
        >
          Zoom out
        </button>
        <button
          type="button"
          className="button small"
          disabled={view.zoom === 1}
          onClick={() => setView(whole)}
        >
          Whole map
        </button>
        <output className="map-reading">
          {at && place ? (
            <>
              <strong>{textOf(valueAt(map, ...at))}</strong> at x {place[0]}, y {place[1]}
            </>
          ) : (
            'Point at the map to read a value'
          )}
        </output>
      </div>
      <div ref={box} className="map-box">
        <canvas
          ref={canvas}
          tabIndex={0}
          role="img"
          aria-label={`Map: ${map.title}. The arrow keys read values, plus and minus zoom${onPick ? ', and Enter chooses the place' : ''}.`}
          style={{ height, cursor: onPick ? 'crosshair' : view.zoom > 1 ? 'grab' : 'default' }}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={() => (drag.current = undefined)}
          onPointerLeave={() => !drag.current && setAt(undefined)}
          onKeyDown={key}
        />
      </div>
      <figcaption>
        <MapLegend map={map} textOf={textOf} />
        {marks.length > 0 && (
          <p className="map-mark">
            <span aria-hidden="true" /> {marks.map((mark) => mark.name).join(', ')}
          </p>
        )}
        <p className="muted">
          {map.ncols} x {map.nrows} cells of {map.cellsize} m, {map.cells.toLocaleString('en')} with
          a value.
          {map.block > 1 &&
            ` This picture shows one cell of every ${map.block} x ${map.block}; the map on your computer has them all.`}{' '}
          Drag to move, and zoom with Ctrl and the wheel.
        </p>
      </figcaption>
    </figure>
  )
}

const rounded = ([x, y]: [number, number]): [number, number] => [
  Math.round(x * 10) / 10,
  Math.round(y * 10) / 10,
]

function ring(pen: CanvasRenderingContext2D, x: number, y: number) {
  for (const [colour, line] of [
    ['#ffffff', 5],
    ['#c2185b', 2.5],
  ] as const) {
    pen.beginPath()
    pen.arc(x, y, 8, 0, 2 * Math.PI)
    pen.strokeStyle = colour
    pen.lineWidth = line
    pen.stroke()
  }
}

function arrows(
  pen: CanvasRenderingContext2D,
  map: MapPreview,
  left: number,
  top: number,
  size: number,
) {
  const { width, height } = pen.canvas.getBoundingClientRect()
  const from = (offset: number) => Math.max(0, Math.floor(-offset / size))
  pen.strokeStyle = '#17212b'
  pen.lineWidth = Math.max(1, size / 16)
  pen.beginPath()
  for (let row = from(top); row < map.height && top + row * size < height; row++) {
    for (let column = from(left); column < map.width && left + column * size < width; column++) {
      const code = valueAt(map, column, row)
      const way = DIRECTIONS.find((each) => each.code === code)
      if (!way) continue
      const long = (size * 0.3) / Math.hypot(way.dx, way.dy)
      const [dx, dy] = [way.dx * long, way.dy * long]
      const [x, y] = [left + (column + 0.5) * size + dx, top + (row + 0.5) * size + dy]
      pen.moveTo(x - 2 * dx, y - 2 * dy)
      pen.lineTo(x, y)
      pen.lineTo(x - dx * 0.7 - dy * 0.5, y - dy * 0.7 + dx * 0.5)
      pen.moveTo(x, y)
      pen.lineTo(x - dx * 0.7 + dy * 0.5, y - dy * 0.7 - dx * 0.5)
    }
  }
  pen.stroke()
}

const MANY = 12

function MapLegend({ map, textOf }: { map: MapPreview; textOf: (value: number) => string }) {
  const classes = useMemo(() => classColours(map), [map])
  if (map.min === null || map.max === null) return <p>This map has no values.</p>
  if (map.kind === 'values') {
    return (
      <div className="map-scale">
        <span className="bar" style={{ background: `linear-gradient(90deg, ${RAMP.join()})` }} />
        {[map.min, middleOf(map), map.max].map((value, i) => (
          <span key={i}>{valueText(map, value)}</span>
        ))}
      </div>
    )
  }
  if (map.kind === 'classes' && classes.length > MANY) {
    return (
      <p>
        {classes.length} areas in this picture. A colour can come back, but not for two areas that
        touch. Point at one to read its number.
      </p>
    )
  }
  const all = classes.reduce((sum, each) => sum + each.cells, 0)
  return (
    <ul className="map-classes">
      {classes.map(({ value, colour, cells }) => (
        <li key={value}>
          <span style={{ background: colour }} aria-hidden="true" />
          {textOf(value)}
          {classes.length > 1 && <small> {Math.round((100 * cells) / all)}%</small>}
        </li>
      ))}
    </ul>
  )
}
