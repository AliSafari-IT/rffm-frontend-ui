import { useEffect, useRef, useState } from 'react'
import type * as MapLibre from 'maplibre-gl'
import {
  FLOOD_LAYERS,
  depthPixels,
  depthText,
  type FloodGauge,
  type FloodLayer,
  type LoadedFloodMap,
} from '../data/floodMap'
import { signed } from '../data/scores'

/** Streets and place names from OpenStreetMap, without a key. See the guide, Privacy and roles. */
const BACKGROUND = 'https://tiles.openfreemap.org/styles/positron'

const EMPTY: MapLibre.StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: 'paper', type: 'background', paint: { 'background-color': '#f3f3f1' } }],
}

/** The map still works without the background, such as when that server cannot be reached. */
async function background(signal: AbortSignal): Promise<MapLibre.StyleSpecification | null> {
  try {
    const answer = await fetch(BACKGROUND, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
    })
    return answer.ok ? ((await answer.json()) as MapLibre.StyleSpecification) : null
  } catch {
    return null
  }
}

function popupContent(title: string, lines: string[]) {
  const box = document.createElement('div')
  box.className = 'flood-popup'
  const heading = document.createElement('strong')
  heading.textContent = title
  box.append(heading)
  for (const line of lines) {
    const p = document.createElement('p')
    p.textContent = line
    box.append(p)
  }
  return box
}

function gaugeLines({
  source,
  peak_measured_m: measured,
  peak_simulated_m: simulated,
}: FloodGauge) {
  const lines = source ? [source] : []
  if (measured !== null) lines.push(`Highest level measured: ${measured.toFixed(2)} m`)
  if (simulated !== null) lines.push(`Highest level simulated: ${simulated.toFixed(2)} m`)
  if (measured !== null && simulated !== null) {
    lines.push(`Difference: ${signed(simulated - measured, 2)} m`)
  }
  return lines
}

/** Puts a name below its gauge where it would cover the name of an earlier one. */
function placeNames(gauges: HTMLElement[]) {
  const taken: DOMRect[] = []
  for (const gauge of gauges) {
    gauge.classList.remove('below')
    const name = gauge.firstElementChild!
    const box = name.getBoundingClientRect()
    const covers = taken.some(
      (other) =>
        box.left < other.right &&
        other.left < box.right &&
        box.top < other.bottom &&
        other.top < box.bottom,
    )
    if (covers) gauge.classList.add('below')
    taken.push(name.getBoundingClientRect())
  }
}

export function FloodMap({
  flood,
  shown,
}: {
  flood: LoadedFloodMap
  shown: Record<FloodLayer, boolean>
}) {
  const box = useRef<HTMLDivElement>(null)
  const [switches, setSwitches] = useState<Record<FloodLayer, (on: boolean) => void>>()
  const [problem, setProblem] = useState<'no-map' | 'no-background'>()

  useEffect(() => {
    const leaving = new AbortController()
    let made: MapLibre.Map | undefined

    async function start() {
      // The map library is large, so only this page loads it.
      const [lib, { default: workerUrl }, style] = await Promise.all([
        import('maplibre-gl'),
        import('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'),
        background(leaving.signal),
        import('maplibre-gl/dist/maplibre-gl.css'),
      ])
      if (leaving.signal.aborted || !box.current) return
      lib.setWorkerUrl(workerUrl)
      const { data, grid } = flood
      const { west, south, east, north } = data.depth
      const instance = new lib.Map({
        container: box.current,
        style: style ?? EMPTY,
        bounds: [west, south, east, north],
        fitBoundsOptions: { padding: 24 },
        maxZoom: 18,
        // One finger scrolls the page and two move the map; the wheel zooms with Ctrl.
        cooperativeGestures: true,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
      })
      made = instance
      instance.touchZoomRotate.disableRotation()
      instance.keyboard.disableRotation()
      instance.addControl(new lib.NavigationControl({ showCompass: false }), 'top-right')
      instance.addControl(new lib.FullscreenControl(), 'top-right')
      instance.addControl(new lib.ScaleControl({ maxWidth: 120 }), 'bottom-left')

      // One popup for all, so that a new one takes the place of the last
      const popup = new lib.Popup({ maxWidth: '260px' })
      instance.on('click', ({ lngLat }) => {
        const { lng, lat } = lngLat
        popup
          .setOffset(0)
          .setLngLat(lngLat)
          .setDOMContent(
            popupContent(depthText(grid, lng, lat), [`${lat.toFixed(5)}, ${lng.toFixed(5)}`]),
          )
          .addTo(instance)
      })
      instance.getCanvas().style.cursor = 'crosshair'

      // Buttons, so that the gauges can be reached with the keyboard too
      const gauges = data.gauges.map((gauge) => {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'flood-gauge'
        const name = document.createElement('span')
        name.textContent = gauge.name
        button.append(name)
        const at: [number, number] = [gauge.lon, gauge.lat]
        button.addEventListener('click', (event) => {
          event.stopPropagation() // no depth popup below it
          popup
            .setOffset(12)
            .setLngLat(at)
            .setDOMContent(popupContent(gauge.name, gaugeLines(gauge)))
            .addTo(instance)
        })
        new lib.Marker({ element: button }).setLngLat(at).addTo(instance)
        return button
      })

      const place = () => placeNames(gauges)
      place()
      instance.on('zoomend', place)
      instance.on('resize', place)

      instance.once('style.load', () => {
        const streets = instance
          .getStyle()
          .layers.filter((layer) => style && layer.layout?.visibility !== 'none')
          .map((layer) => layer.id)
        addFlood(instance, flood)
        const visible = (ids: string[], on: boolean) => {
          for (const id of ids) {
            instance.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none')
          }
        }
        setSwitches({
          background: (on) => visible(streets, on),
          depth: (on) => visible(['depth'], on),
          river: (on) => visible(['river'], on),
          gauges: (on) => gauges.forEach((button) => (button.hidden = !on)),
        })
        if (!style) setProblem('no-background')
      })
    }

    // Without WebGL 2 the library cannot draw at all.
    start().catch(() => {
      if (!leaving.signal.aborted) setProblem('no-map')
    })
    return () => {
      leaving.abort()
      made?.remove()
      setSwitches(undefined)
      setProblem(undefined)
    }
  }, [flood])

  useEffect(() => {
    if (!switches) return
    for (const layer of FLOOD_LAYERS) switches[layer](shown[layer])
  }, [switches, shown])

  return (
    <>
      <div
        ref={box}
        className="flood-map"
        role="region"
        aria-label={`Map of ${flood.data.title}`}
        hidden={problem === 'no-map'}
      />
      {problem === 'no-map' && (
        <p role="alert" className="error">
          This browser could not draw the map. It needs WebGL 2, which may be switched off. The
          levels at the gauges are in the table below.
        </p>
      )}
      {problem === 'no-background' && (
        <p role="status" className="muted">
          The background map could not be loaded. The flood itself is complete.
        </p>
      )}
    </>
  )
}

/** Puts the flood on the map, below the place names of the background. */
function addFlood(map: MapLibre.Map, { data, grid }: LoadedFloodMap) {
  const { west, south, east, north } = data.depth
  const names = map.getStyle().layers.find((layer) => layer.type === 'symbol')?.id

  const canvas = document.createElement('canvas')
  canvas.width = grid.width
  canvas.height = grid.height
  canvas
    .getContext('2d')
    ?.putImageData(new ImageData(depthPixels(grid), grid.width, grid.height), 0, 0)
  map.addSource('depth', {
    type: 'canvas',
    canvas,
    animate: false,
    coordinates: [
      [west, north],
      [east, north],
      [east, south],
      [west, south],
    ],
  })
  map.addLayer(
    {
      id: 'depth',
      type: 'raster',
      source: 'depth',
      paint: { 'raster-opacity': 0.85, 'raster-fade-duration': 0 },
    },
    names,
  )

  map.addSource('river', {
    type: 'geojson',
    data: { type: 'Feature', properties: {}, geometry: data.river },
  })
  map.addLayer(
    {
      id: 'river',
      type: 'line',
      source: 'river',
      paint: { 'line-color': '#ffffff', 'line-width': 1.5 },
    },
    names,
  )
}
