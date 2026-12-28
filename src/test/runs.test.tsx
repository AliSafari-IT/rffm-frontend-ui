import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ModelRunDetail } from '../data/api'
import { POLL_MS } from '../data/usePolling'
import { bundle } from './bundle'
import { fakeApi, open } from './fakeApi'

const ada = { id: 'a', email: 'ada@example.com', roles: ['modeler'] }
const eve = { id: 'e', email: 'eve@example.com', roles: [] }
const root = { id: 'r', email: 'root@example.com', roles: ['admin', 'modeler'] }
const laptop = { id: 'c1', name: 'Laptop', created_at: '2026-12-21T10:00:00Z', last_seen_at: null }

const run = (change: Partial<ModelRunDetail> = {}): ModelRunDetail => ({
  id: 'run-1',
  type: 'run_package',
  owner_id: ada.id,
  config_path: 'basins/oder/config.json',
  status: 'queued',
  attempts: 0,
  runner: null,
  error: null,
  created_at: '2026-12-21T10:00:00Z',
  started_at: null,
  finished_at: null,
  log: [],
  options: null,
  progress: null,
  ...change,
})

const LIST = 'GET /jobs?limit=50&offset=0&map_steps=false'
const nextPoll = () => act(() => vi.advanceTimersByTimeAsync(POLL_MS))

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('list of runs', () => {
  it('starts a run and opens its page', async () => {
    fakeApi({
      'GET /me': [200, ada],
      'GET /runners': [200, [laptop]],
      [LIST]: [200, []],
      'POST /jobs': (body) => {
        expect(body).toEqual({ type: 'run_package', config_path: 'basins/oder/config.json' })
        return [201, run()]
      },
      'GET /jobs/run-1': [200, run()],
    })
    const router = open('/runs')
    await userEvent.type(await screen.findByLabelText(/Settings file/), 'basins/oder/config.json ')
    await userEvent.click(screen.getByRole('button', { name: 'Start the run' }))
    expect(await screen.findByText('Waiting')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/runs/run-1')
  })

  it('says what is wrong with a path', async () => {
    fakeApi({
      'GET /me': [200, ada],
      'GET /runners': [200, [laptop]],
      [LIST]: [200, []],
      'POST /jobs': [422, { detail: [{ msg: 'Value error, the path must be relative' }] }],
    })
    open('/runs')
    await userEvent.type(await screen.findByLabelText(/Settings file/), '/etc/config.json')
    await userEvent.click(screen.getByRole('button', { name: 'Start the run' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('The path must be relative.')
  })

  it('asks for a computer first', async () => {
    fakeApi({ 'GET /me': [200, ada], 'GET /runners': [200, []], [LIST]: [200, []] })
    open('/runs')
    expect(await screen.findByRole('link', { name: 'Set up a computer' })).toHaveAttribute(
      'href',
      '/account/computer',
    )
    expect(screen.queryByRole('button', { name: 'Start the run' })).not.toBeInTheDocument()
  })

  it('shows an admin whose run it is, and pages through many runs', async () => {
    const many = Array.from({ length: 50 }, (_, i) => run({ id: `run-${i}`, status: 'failed' }))
    fakeApi({
      'GET /me': [200, root],
      'GET /users': [200, [ada, root]],
      'GET /runners': [200, [laptop]],
      [LIST]: [200, many],
      'GET /jobs?limit=50&offset=50&map_steps=false': [200, [run({ config_path: 'config.json' })]],
    })
    open('/runs')
    expect(await screen.findAllByText(/ada@example.com/)).toHaveLength(50)
    expect(screen.getAllByRole('link', { name: 'basins/oder' })).toHaveLength(50)
    await userEvent.click(screen.getByRole('button', { name: 'Older runs' }))
    expect(await screen.findByRole('link', { name: 'config.json' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Older runs' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Newer runs' })).toBeInTheDocument()
  })

  it('is closed to people without the role', async () => {
    const calls = fakeApi({ 'GET /me': [200, eve] })
    open('/runs')
    expect(await screen.findByText(/an admin must first approve your account/)).toBeInTheDocument()
    expect(calls).not.toContain(LIST)
  })
})

describe('one run', () => {
  it('follows the run until it is finished, also through a lost connection', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    let answer: [number, unknown] = [200, run()]
    const calls = fakeApi({ 'GET /me': [200, ada], 'GET /jobs/run-1': () => answer })
    open('/runs/run-1')
    expect(await screen.findByText('Waiting')).toBeInTheDocument()

    answer = [200, run({ status: 'running', runner: 'Laptop', log: ['day 1', 'day 2'] })]
    await nextPoll()
    expect(await screen.findByText('Running')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Last lines of the log' })).toHaveTextContent('day 2')

    answer = [503, {}]
    await nextPoll()
    expect(await screen.findByRole('alert')).toHaveTextContent('not available right now')
    expect(screen.getByText('Running')).toBeInTheDocument()

    answer = [200, run({ status: 'succeeded', runner: 'Laptop' })]
    await nextPoll()
    expect(await screen.findByText('Finished')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel the run' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Download the results file' })).toHaveAttribute(
      'href',
      '/api/jobs/run-1/results',
    )

    const before = calls.length
    await nextPoll()
    await nextPoll()
    expect(calls).toHaveLength(before)
  })

  it('asks before it cancels', async () => {
    let status: ModelRunDetail['status'] = 'running'
    const calls = fakeApi({
      'GET /me': [200, ada],
      'GET /jobs/run-1': () => [200, run({ status })],
      'POST /jobs/run-1/cancel': () => {
        status = 'cancelled'
        return [200, run({ status })]
      },
    })
    open('/runs/run-1')
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel the run' }))
    expect(calls).not.toContain('POST /jobs/run-1/cancel')
    await userEvent.click(screen.getByRole('button', { name: 'Yes, cancel' }))
    expect(await screen.findByText('Cancelled')).toBeInTheDocument()
  })

  it('shows why a run failed, or that there is no such run', async () => {
    fakeApi({
      'GET /me': [200, ada],
      'GET /jobs/run-1': [200, run({ status: 'failed', error: 'P.txt is missing' })],
      'GET /jobs/other': [404, { detail: 'There is no job with this id.' }],
    })
    const router = open('/runs/run-1')
    expect(await screen.findByText('P.txt is missing')).toBeInTheDocument()
    await act(() => router.navigate('/runs/other'))
    expect(await screen.findByRole('alert')).toHaveTextContent('There is no job with this id.')
    expect(screen.queryByText('P.txt is missing')).not.toBeInTheDocument()
  })
})

describe('a failed run', () => {
  const failed = (change: Partial<ModelRunDetail>) => {
    fakeApi({
      'GET /me': [200, ada],
      'GET /jobs/run-1': [200, run({ status: 'failed', ...change })],
    })
    open('/runs/run-1')
    return screen.findByRole('region', { name: 'What went wrong' })
  }

  it('tells what went wrong, at which step and what to do', async () => {
    const box = await failed({
      error: 'The model stopped: P.txt has fewer rows.\n\nAdd the missing rows.',
      log: ['a line'],
      progress: { step: 'reading', model: 'semi', done: 0, total: 100 },
    })
    expect(within(box).getByText('The model stopped: P.txt has fewer rows.')).toBeInTheDocument()
    expect(within(box).getByText(/while your computer read the maps/)).toBeInTheDocument()
    expect(within(box).getByText('Add the missing rows.')).toBeInTheDocument()
    expect(within(box).getByRole('link', { name: /technical log/ })).toHaveAttribute('href', '#log')
    expect(screen.getByRole('region', { name: /Technical log/ })).toHaveTextContent('a line')
  })

  it.each([
    [['rffm-wetspa: error: soil.asc not found'], 'The model stopped: soil.asc not found'],
    [
      ['Traceback (most recent call last):', '  File "x"', 'OverflowError: (34, "too large")'],
      /does not know \(OverflowError: \(34, "too large"\)\)/,
    ],
    [['step 1'], /did not say why/],
  ])('reads the log of an older runner, which only tells the exit code', async (log, text) => {
    const box = await failed({ error: 'rffm-wetspa run stopped with exit code 1.', log })
    expect(within(box).getByText(text)).toBeInTheDocument()
    expect(within(box).queryByText(/exit code/)).not.toBeInTheDocument()
  })

  it('gives advice when the computer went silent', async () => {
    const box = await failed({ error: 'The runner stopped responding 3 times.', log: [] })
    expect(within(box).getByText(/stays on and awake/)).toBeInTheDocument()
    expect(within(box).queryByRole('link')).not.toBeInTheDocument()
  })
})

describe('results of a run in the explorer', () => {
  it('shows AM before the hydrograph, and leads back to the run', async () => {
    fakeApi({ 'GET /me': [200, ada], 'GET /jobs/run-1/results': [200, bundle()] })
    open('/explorer?run=run-1')
    expect(await screen.findByRole('heading', { level: 1, name: 'My basin' })).toBeInTheDocument()
    const am = screen.getByRole('region', { name: 'Aggregated measure' })
    const chart = screen.getByRole('figure')
    expect(am.compareDocumentPosition(chart)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(screen.getByRole('link', { name: 'Back to the run' })).toHaveAttribute(
      'href',
      '/runs/run-1',
    )
  })

  it('says why results cannot be shown, and offers the sample', async () => {
    fakeApi({ 'GET /me': [200, ada], 'GET /jobs/run-1/results': [404, { detail: 'No results.' }] })
    const router = open('/explorer?run=run-1')
    expect(await screen.findByText('No results.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Back to the sample' }))
    await waitFor(() => expect(router.state.location.search).toBe(''))
    expect(screen.queryByText('No results.')).not.toBeInTheDocument()
  })
})

describe('a check of the input data among the runs', () => {
  it('is named, and does not offer the explorer', async () => {
    const check = run({
      type: 'inspection',
      status: 'succeeded',
      options: { validation_suffix: null },
    })
    fakeApi({
      'GET /me': [200, ada],
      'GET /runners': [200, [laptop]],
      [LIST]: [200, [check]],
      'GET /jobs/run-1': [200, check],
    })
    const router = open('/runs')
    expect(await screen.findByText(/^Check of the input data/)).toBeInTheDocument()
    await act(() => router.navigate('/runs/run-1'))
    expect(await screen.findByText('Check of the input data')).toBeInTheDocument()
    expect(screen.queryByText(/Sensitivity analysis only/)).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Open the results' })).not.toBeInTheDocument()
  })

  it('says that it waits for a newer runner', async () => {
    fakeApi({
      'GET /me': [200, ada],
      'GET /runners': [200, [laptop]],
      'GET /jobs/run-1': [200, run({ type: 'inspection', needs_newer_runner: true })],
    })
    open('/runs/run-1')
    expect(await screen.findByText(/waits for a newer runner/)).toBeInTheDocument()
  })
})

describe('what a model run is doing', () => {
  const seen = (secondsAgo: number) => ({
    ...laptop,
    last_seen_at: new Date(Date.now() - secondsAgo * 1000).toISOString(),
  })
  const show = (change: Partial<ModelRunDetail>, computers: unknown[], runs: unknown[] = []) => {
    fakeApi({
      'GET /me': [200, ada],
      'GET /runners': [200, computers],
      [LIST]: [200, runs],
      'GET /jobs/run-1': [200, run(change)],
    })
    open('/runs/run-1')
  }
  const started = (secondsAgo: number) => ({
    status: 'running' as const,
    attempts: 1,
    runner: 'Laptop',
    started_at: new Date(Date.now() - secondsAgo * 1000).toISOString(),
  })

  it('says what to do when the computer is not connected', async () => {
    show({}, [seen(300)])
    expect(await screen.findByText('Your computer is not connected.')).toBeInTheDocument()
    expect(screen.getByText(/Last contact with Laptop: 5 min 0\d s ago/)).toBeInTheDocument()
    expect(screen.getByText('systemctl --user restart rffm-runner')).toBeInTheDocument()
  })

  it('says that the run starts soon, or what it waits for', async () => {
    show({}, [laptop, { ...seen(5), id: 'c2', name: 'Desktop' }])
    expect(await screen.findByText('Desktop is connected.')).toBeInTheDocument()
    expect(await screen.findByText('The run starts within a few seconds.')).toBeInTheDocument()
  })

  it('names the run that goes first', async () => {
    const other = run({ id: 'run-0', status: 'running', config_path: 'basins/rhine/config.json' })
    show({}, [seen(5)], [run(), other])
    expect(await screen.findByText(/busy with/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'basins/rhine' })).toHaveAttribute(
      'href',
      '/runs/run-0',
    )
  })

  it('shows the stage, the percentage and the time left', async () => {
    const progress = { step: 'simulation', model: 'distributed', done: 40, total: 100 } as const
    show({ ...started(300), progress: { ...progress, seconds_left: 430 } }, [seen(3)])
    expect(
      await screen.findByRole('heading', { name: 'Step 2 of 3: Calculate the flow' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Calculate the flow' })).toHaveValue(40)
    expect(screen.getByRole('progressbar', { name: 'Read the input' })).toHaveValue(100)
    expect(screen.getByText('40%')).toBeInTheDocument()
    expect(screen.getByText('7 min 10 s')).toBeInTheDocument()
    expect(screen.getByText(/^5 min 0\d s$/)).toBeInTheDocument()
  })

  it('does not promise a time before it is known', async () => {
    const progress = { step: 'reading', model: 'semi', done: 0, total: 100 } as const
    show({ ...started(5), progress }, [seen(3)])
    expect(await screen.findByText('Not known yet')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Read the input' })).not.toHaveAttribute('value')
  })

  it('says that an older model tells nothing', async () => {
    show(started(90), [seen(3)])
    expect(await screen.findByText(/too old to tell how far it is/)).toBeInTheDocument()
    expect(screen.queryByText('Time left, about')).not.toBeInTheDocument()
  })

  it('does not call the computer of somebody else yours', async () => {
    show({ owner_id: 'somebody' }, [seen(300)])
    expect(await screen.findByText(/runner of its owner/)).toBeInTheDocument()
    expect(screen.queryByText('Your computer is not connected.')).not.toBeInTheDocument()
  })
})

describe('alerts about the parameters', () => {
  it.each(['running', 'succeeded', 'failed'] as const)(
    'shows them when the run is %s',
    async (status) => {
      const warnings = [
        'Parameter values outside their usual range: g_max is 5 (usual: 50 to 500).',
      ]
      fakeApi({
        'GET /me': [200, ada],
        'GET /jobs/run-1': [
          200,
          run({
            status,
            progress: { step: 'writing', model: 'semi', done: 100, total: 100, warnings },
          }),
        ],
      })
      open('/runs/run-1')
      const box = await screen.findByRole('region', { name: 'Look at your parameters' })
      expect(within(box).getByRole('listitem')).toHaveTextContent('g_max is 5')
    },
  )
})
