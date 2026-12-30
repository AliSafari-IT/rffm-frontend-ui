import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import sample from '../../public/data/sample-flood-map.json'
import {
  depthAt,
  depthColor,
  depthPixels,
  depthText,
  readFloodMap,
  type DepthGrid,
} from '../data/floodMap'
import { MapPage } from '../pages/MapPage'

const layer = { image: 'x.png', step_m: 0.05, lowest_m: 0.1, west: 0, east: 4, south: 0, north: 60 }
// 4 columns and 2 rows; 60° north is so far that half the height is not half the latitude
const grid: DepthGrid = {
  width: 4,
  height: 2,
  values: Uint8Array.from([0, 20, 255, 10, 40, 0, 0, 100]),
  layer,
}

/** Stands in for the map library, which needs WebGL. */
const map = vi.hoisted(() => {
  const state = {
    fails: false,
    visibility: {} as Record<string, string>,
    layers: [] as { id: string; type: string }[],
    on: {} as Record<string, (event: unknown) => void>,
    popups: [] as HTMLElement[],
    removed: 0,
  }
  class FakeMap {
    touchZoomRotate = { disableRotation() {} }
    keyboard = { disableRotation() {} }
    container: HTMLElement
    constructor(options: { container: HTMLElement; style: { layers: typeof state.layers } }) {
      if (state.fails) throw new Error('no WebGL')
      this.container = options.container
      state.layers = [...options.style.layers]
    }
    addControl() {}
    once(_: string, run: () => void) {
      queueMicrotask(run)
    }
    on(name: string, run: (event: unknown) => void) {
      state.on[name] = run
    }
    getCanvas() {
      return document.createElement('canvas')
    }
    getStyle() {
      return { layers: state.layers }
    }
    addSource() {}
    addLayer(layer: { id: string; type: string }, before?: string) {
      const at = state.layers.findIndex((l) => l.id === before)
      state.layers.splice(at < 0 ? state.layers.length : at, 0, layer)
    }
    setLayoutProperty(id: string, _: string, value: string) {
      state.visibility[id] = value
    }
    remove() {
      state.removed++
    }
  }
  class Popup {
    setOffset() {
      return this
    }
    setLngLat() {
      return this
    }
    setDOMContent(content: HTMLElement) {
      state.popups.push(content)
      return this
    }
    addTo() {
      return this
    }
  }
  class Marker {
    element: HTMLElement
    constructor(options: { element: HTMLElement }) {
      this.element = options.element
    }
    setLngLat() {
      return this
    }
    addTo(target: FakeMap) {
      target.container.append(this.element)
      return this
    }
  }
  class Control {}
  const lib = {
    Map: FakeMap,
    Popup,
    Marker,
    NavigationControl: Control,
    FullscreenControl: Control,
    ScaleControl: Control,
    setWorkerUrl() {},
  }
  return { state, lib }
})
vi.mock('maplibre-gl', () => map.lib)
vi.mock('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url', () => ({ default: 'worker.js' }))

const STREETS = {
  version: 8,
  sources: {},
  layers: [
    { id: 'land', type: 'background' },
    { id: 'towns', type: 'symbol' },
  ],
}

function answers(background: () => Response) {
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.startsWith('https://tiles.openfreemap.org/')) return background()
    if (url === '/data/sample-flood-map.json') return new Response(JSON.stringify(sample))
    if (url === `/data/${sample.depth.image}`) return new Response('picture')
    return new Response('', { status: 404 })
  })
}

beforeEach(() => {
  Object.assign(map.state, { fails: false, visibility: {}, popups: [], on: {}, removed: 0 })
  vi.stubGlobal('ImageData', class {})
  vi.stubGlobal('createImageBitmap', async () => ({ width: 2, height: 1, close() {} }))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage() {},
    putImageData() {},
    getImageData: () => ({ data: Uint8ClampedArray.from([44, 44, 44, 255, 0, 0, 0, 255]) }),
  } as unknown as null)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('depths', () => {
  it('finds the pixel of a place in web mercator', () => {
    expect(depthAt(grid, 1.5, 59)).toBeCloseTo(1)
    // The middle of the picture is at 35.3°, not at 30°
    expect(depthAt(grid, 0.5, 36)).toBe(0)
    expect(depthAt(grid, 0.5, 34)).toBeCloseTo(2)
    expect(depthAt(grid, 5, 30)).toBeNull()
    expect(depthAt(grid, 1, 61)).toBeNull()
  })

  it('says in words what a place is like', () => {
    expect(depthText(grid, 1.5, 59)).toBe('1.0 m deep')
    expect(depthText(grid, 0.5, 59)).toBe('Dry, or less than 0.1 m of water')
    expect(depthText(grid, 2.5, 59)).toBe('At least 12.8 m deep')
    expect(depthText(grid, -1, 30)).toBe('Outside the area of this map')
  })

  it('colours wet pixels by class and leaves dry ones transparent', () => {
    expect(depthColor(0.5)).toBe('#9ecae1')
    expect(depthColor(0.49)).toBe('#c6dbef')
    expect(depthColor(20)).toBe('#08264f')
    const pixels = depthPixels(grid)
    expect([...pixels.slice(0, 8)]).toEqual([0, 0, 0, 0, 0x6b, 0xae, 0xd6, 255])
  })
})

describe('readFloodMap', () => {
  it('reads the sample', () => {
    const data = readFloodMap(sample)
    expect(data.gauges.map((g) => g.name)).toEqual(['Siloam Springs', 'Lake Frances', 'Watts'])
    for (const { lon, lat } of data.gauges) {
      expect(lon > data.depth.west && lon < data.depth.east).toBe(true)
      expect(lat > data.depth.south && lat < data.depth.north).toBe(true)
    }
  })

  it.each([
    [{}, 'not a flood map'],
    [{ ...sample, schema: 2 }, 'format version 2'],
    [{ ...sample, depth: { ...sample.depth, west: 'x' } }, '“west” is not a number'],
    [{ ...sample, depth: { ...sample.depth, west: 100 } }, 'place of the depths'],
    [{ ...sample, gauges: [{ name: 'A' }] }, '“lon” is not a number'],
  ])('refuses a wrong file (%#)', (data, message) => {
    expect(() => readFloodMap(data)).toThrow(message)
  })
})

describe('the flood map of a run', () => {
  const result = {
    ...sample,
    title: 'Flood of April 2004',
    river: { type: 'MultiPolygon', coordinates: [] },
    gauges: [{ ...sample.gauges[2], peak_measured_m: null, peak_simulated_m: 278.84 }],
    depth: { ...sample.depth, image: 'data:image/png;base64,AAAA' },
    start: '2004-04-22T00:00',
    end: '2004-04-27T00:00',
    summary: { flooded_area_km2: 6.944, max_depth_m: 6.94 },
    inflow: {
      title: 'Illinois River',
      model: 'WetSpa 2.0.0 (semi)',
      start: '2004-04-22T00:00',
      dt_hours: 1,
      points: [{ name: 'siloam_springs', q_m3s: [10, 686, 300] }],
    },
  }
  const show = (content: unknown) => {
    vi.stubGlobal('fetch', async ({ url }: Request) =>
      url.endsWith('/jobs/run-1/results')
        ? new Response(JSON.stringify(content))
        : new Response('', { status: 503 }),
    )
    render(
      <MemoryRouter initialEntries={['/map?run=run-1']}>
        <MapPage />
      </MemoryRouter>,
    )
  }

  it('shows the flood, the flow that caused it and what not to use it for', async () => {
    show(result)
    expect(await screen.findByRole('heading', { name: 'Flood of April 2004' })).toBeInTheDocument()
    expect(screen.getByText(/not a flood forecast/)).toBeInTheDocument()
    expect(screen.getByText(/flood peaks are often much too low/)).toBeInTheDocument()
    expect(screen.getByText('6.94 km²')).toBeInTheDocument()
    expect(screen.getByText('686 m³/s')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'River flow into the flood model' })).toBeInTheDocument()
    expect(screen.queryByText('Rainfall')).not.toBeInTheDocument()
    // No measured levels and no outline of the river, so nothing about them
    expect(screen.queryByRole('columnheader', { name: 'Measured' })).not.toBeInTheDocument()
    expect(screen.getByRole('row', { name: /Watts/ })).toHaveTextContent('278.84')
    expect(screen.queryByRole('checkbox', { name: /River/ })).not.toBeInTheDocument()
  })

  it.each([
    [{ format: 'rffm-results', schema: 1 }, 'not a flood map'],
    [{ ...result, depth: sample.depth }, 'picture with the depths is missing'],
    [{ ...result, inflow: { ...result.inflow, points: [{ name: 'a' }] } }, 'has no flow'],
  ])('refuses other results (%#)', async (content, message) => {
    show(content)
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
  })
})

describe('MapPage', () => {
  const show = () => render(<MapPage />, { wrapper: MemoryRouter })

  it('shows the flood below the place names, and switches layers', async () => {
    answers(() => new Response(JSON.stringify(STREETS)))
    show()
    const gauge = await screen.findByRole('button', { name: 'Watts' })
    await waitFor(() => expect(map.state.visibility.depth).toBe('visible'))
    expect(map.state.layers.map((l) => l.id)).toEqual(['land', 'depth', 'river', 'towns'])

    await userEvent.click(screen.getByRole('checkbox', { name: 'Water depth' }))
    expect(map.state.visibility).toMatchObject({ depth: 'none', river: 'visible' })
    await userEvent.click(screen.getByRole('checkbox', { name: 'Background map' }))
    expect(map.state.visibility).toMatchObject({ land: 'none', towns: 'none', river: 'visible' })
    await userEvent.click(screen.getByRole('checkbox', { name: 'Gauges' }))
    expect(gauge).not.toBeVisible()
  })

  it('tells the depth at a click, and the levels at a gauge', async () => {
    answers(() => new Response(JSON.stringify(STREETS)))
    show()
    const gauge = await screen.findByRole('button', { name: 'Watts' })
    const { west, north, east } = sample.depth
    map.state.on.click!({ lngLat: { lng: west + (east - west) / 4, lat: north - 0.001 } })
    expect(map.state.popups[0]).toHaveTextContent('2.2 m deep')
    await userEvent.click(gauge)
    expect(map.state.popups[1]).toHaveTextContent(/Watts.*Highest level measured: 280\.88 m/)
  })

  it('works without the background map', async () => {
    answers(() => new Response('', { status: 503 }))
    show()
    expect(await screen.findByText(/background map could not be loaded/)).toBeInTheDocument()
    await waitFor(() => expect(map.state.visibility.depth).toBe('visible'))
  })

  it('keeps the table when the browser cannot draw a map', async () => {
    map.state.fails = true
    answers(() => new Response(JSON.stringify(STREETS)))
    show()
    expect(await screen.findByRole('alert')).toHaveTextContent('WebGL 2')
    expect(screen.getByRole('row', { name: /Watts/ })).toHaveTextContent('280.88')
  })

  it('takes the map away when the page is left', async () => {
    answers(() => new Response(JSON.stringify(STREETS)))
    const { unmount } = show()
    await screen.findByRole('button', { name: 'Watts' })
    unmount()
    expect(map.state.removed).toBe(1)
  })

  it('says so when the flood cannot be loaded', async () => {
    vi.stubGlobal('fetch', async () => new Response('', { status: 404 }))
    show()
    expect(await screen.findByRole('alert')).toHaveTextContent('HTTP 404')
  })
})
