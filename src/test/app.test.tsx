import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { describe, expect, it } from 'vitest'
import { routes } from '../routes'

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

describe('app', () => {
  it('shows the platform and its eight stages on the home page', () => {
    renderAt('/')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/one platform/i)
    const stages = screen.getAllByRole('listitem').filter((li) => li.classList.contains('stage'))
    expect(stages).toHaveLength(8)
    expect(within(stages[0]!).getByText('Available')).toBeInTheDocument()
  })

  it('navigates to the RFFM model page', async () => {
    const router = renderAt('/')
    const nav = screen.getByRole('navigation', { name: 'Main' })
    await userEvent.click(within(nav).getByRole('link', { name: 'RFFM model' }))
    expect(router.state.location.pathname).toBe('/models/rffm')
    expect(
      screen.getByRole('heading', { level: 1, name: 'RFFM hydrological model' }),
    ).toBeInTheDocument()
    const methods = screen.getByRole('list', { name: 'Calibration methods' })
    expect(within(methods).getAllByRole('listitem')).toHaveLength(5)
    expect(within(methods).getByRole('heading', { name: /PEST/ })).toBeInTheDocument()
  })

  it('sends the old WetSpa address to the RFFM model page', () => {
    const router = renderAt('/models/wetspa')
    expect(router.state.location.pathname).toBe('/models/rffm')
    expect(
      screen.getByRole('heading', { level: 1, name: 'RFFM hydrological model' }),
    ).toBeInTheDocument()
  })

  it('has skeleton routes for the planned views', () => {
    renderAt('/scenarios')
    expect(screen.getByRole('heading', { level: 1, name: 'Scenarios' })).toBeInTheDocument()
    expect(screen.getByText('Planned')).toBeInTheDocument()
  })

  it('shows a not-found page for unknown addresses', () => {
    renderAt('/no/such/page')
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })
})
