import { cleanup, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeApi, open } from './fakeApi'

const ada = { id: 'a', email: 'ada@example.com', roles: ['modeler'], status: 'approved' }
const computer = (name: string, updates?: string[]) => ({
  id: name,
  name,
  created_at: '2026-12-21T10:00:00Z',
  last_seen_at: new Date().toISOString(),
  updates,
})
const show = (path: string, computers: unknown[]) => {
  const jobs = 'GET /jobs?type=inspection&mine=true&limit=100'
  fakeApi({ 'GET /me': [200, ada], 'GET /runners': [200, computers], [jobs]: [200, []] })
  open(path)
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('the notice of an update', () => {
  it.each(['/', '/account', '/runs/new-calibration'])(
    'is on %s and leads to the commands',
    async (path) => {
      show(path, [computer('Laptop', ['wetspa'])])
      const notice = (await screen.findByText('An update is ready for Laptop.')).closest('p')!
      expect(notice).toHaveTextContent('There is a newer WetSpa.')
      expect(within(notice).getByRole('link')).toHaveAttribute('href', '/account/computer#update')
    },
  )

  it('goes away by itself beside the commands', async () => {
    show('/account/computer', [computer('Laptop', ['runner'])])
    const notice = (await screen.findByText('An update is ready for Laptop.')).closest('p')!
    expect(notice).toHaveTextContent('goes away by itself after the update')
  })

  it('is only there for the computers that need it', async () => {
    show('/account', [
      computer('New', []),
      computer('Unknown'),
      computer('Old', ['runner', 'wetspa']),
      computer('Half', ['runner']),
    ])
    const notices = await screen.findAllByText(/An update is ready for/)
    expect(notices.map((notice) => notice.closest('p')!.textContent)).toEqual([
      'An update is ready for Old. There is a newer WetSpa and a newer runner. See how to update',
      'An update is ready for Half. There is a newer runner. See how to update',
    ])
  })
})
