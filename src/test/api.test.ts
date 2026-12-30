import { afterEach, describe, expect, it, vi } from 'vitest'
// @ts-expect-error The website has no types of Node.js. A Request cannot read the File of jsdom.
import { File } from 'node:buffer'
import { api, ApiError, OFFLINE } from '../data/api'

/** Answers every request with this, and keeps the requests. */
function server(status: number, body: string | null, type = 'application/json') {
  const requests: Request[] = []
  vi.stubGlobal('fetch', async (request: Request) => {
    requests.push(request)
    return new Response(body, { status, headers: { 'Content-Type': type } })
  })
  return requests
}

const refusal = async (request: Promise<unknown>) => {
  const error = await request.then(
    () => undefined,
    (reason: unknown) => reason,
  )
  expect(error).toBeInstanceOf(ApiError)
  const { status, code, message } = error as ApiError
  return { status, code, message }
}

const origin = window.location.origin

afterEach(() => vi.unstubAllGlobals())

describe('requests', () => {
  it('has /api once in every address, and sends the session cookie only to this website', async () => {
    const requests = server(200, '[]')
    await api.runs(1)
    await api.mapSteps('mill creek/maps.toml')
    await api.run('a/b')
    expect(requests.map(({ url }) => url)).toEqual([
      `${origin}/api/jobs?limit=50&offset=50&map_steps=false`,
      `${origin}/api/jobs?type=map_step&mine=true&limit=100&config_path=mill%20creek%2Fmaps.toml`,
      `${origin}/api/jobs/a%2Fb`,
    ])
    for (const request of requests) {
      expect(request.method).toBe('GET')
      expect(request.credentials).toBe('same-origin')
      expect(request.headers.has('Authorization')).toBe(false)
    }
  })

  it('starts a model run', async () => {
    const requests = server(201, '{"id":"run-1","status":"queued"}')
    const config = {
      format: 'rffm-run' as const,
      schema: 1 as const,
      solver: 'wetspa',
      title: 'Mill Creek',
      domain: { path: 'mill-creek/wetspa.json' },
    }
    expect(await api.startModel(config)).toMatchObject({ id: 'run-1', status: 'queued' })
    const [request] = requests
    expect(`${request?.method} ${request?.url}`).toBe(`POST ${origin}/api/jobs`)
    expect(request?.credentials).toBe('same-origin')
    expect(request?.headers.get('Content-Type')).toBe('application/json')
    expect(await request?.json()).toEqual({ type: 'run_model', config })
  })

  it('sends a program as it is', async () => {
    const requests = server(200, '[]')
    await api.putProgram(new File(['the bytes'], 'wetspa.tar.gz'))
    const [request] = requests
    expect(`${request?.method} ${request?.url}`).toBe(`PUT ${origin}/api/programs`)
    expect(request?.headers.get('Content-Type')).toBe('application/gzip')
    expect(await request?.text()).toBe('the bytes')
  })

  it('takes an answer without content', async () => {
    server(204, null)
    expect(await api.unlinkComputer('c-1')).toBeUndefined()
  })
})

describe('error answers', () => {
  it('reads the standard form', async () => {
    const problem = {
      type: 'about:blank',
      title: 'Unprocessable Content',
      status: 422,
      code: 'validation_failed',
      detail: 'The path must be relative.',
      errors: [
        { type: 'value_error', loc: ['body', 'config_path'], msg: 'the path must be relative' },
      ],
    }
    server(422, JSON.stringify(problem), 'application/problem+json')
    expect(await refusal(api.startRun('/etc'))).toEqual({
      status: 422,
      code: 'validation_failed',
      message: 'The path must be relative.',
    })
  })

  it('reads those of the API before 0.2.0', async () => {
    server(404, '{"detail":"There is no such job."}')
    expect(await refusal(api.run('x'))).toEqual({
      status: 404,
      code: undefined,
      message: 'There is no such job.',
    })
    server(422, '{"detail":[{"loc":["body"],"msg":"Value error, the path must be relative"}]}')
    expect((await refusal(api.startRun('/etc'))).message).toBe('The path must be relative.')
  })

  it('reads the codes of the sign-in service', async () => {
    server(409, '{"error":"status_changed"}')
    expect((await refusal(api.setAccess('u-1', 'pending', 'approved'))).message).toMatch(
      /Another admin already changed/,
    )
  })

  it('does not show the text of a server that has a problem', async () => {
    server(
      503,
      '{"code":"database_unavailable","detail":"No database"}',
      'application/problem+json',
    )
    expect(await refusal(api.me())).toEqual({
      status: 503,
      code: 'database_unavailable',
      message: OFFLINE,
    })
  })

  it.each([
    [200, '<!doctype html>', 'text/html'],
    [502, '<html>Bad gateway</html>', 'text/html'],
    [400, 'Invalid host header', 'text/plain'],
  ])('takes an answer %i that is not JSON as no answer', async (...answer) => {
    server(...answer)
    expect(await refusal(api.me())).toEqual({ status: 0, code: undefined, message: OFFLINE })
  })
})
