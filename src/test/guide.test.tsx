import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GUIDE_PAGES } from '../data/guide'
import { routes } from '../routes'
import { fakeApi } from './fakeApi'

const pictures = Object.keys(import.meta.glob('/public/guide-pictures/*.webp'))
const slugs = GUIDE_PAGES.map((page) => page.slug)

async function openGuide(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const { container } = render(<RouterProvider router={router} />)
  await waitFor(() => expect(container.querySelector('.guide h1')).not.toBeNull(), {
    timeout: 5000,
  })
  return container
}

beforeEach(() => {
  fakeApi({})
  vi.spyOn(window, 'scrollTo').mockImplementation((() => Promise.resolve()) as never)
})

describe('guide', () => {
  it.each(GUIDE_PAGES)('shows the page $slug, with links that work', async ({ slug, title }) => {
    const container = await openGuide(`/guide/${slug}`)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(title)

    const known = (routes[0]?.children ?? []).map((route) => `/${route.path ?? ''}`)
    for (const link of container.querySelectorAll('article a[href^="/"]')) {
      const href = link.getAttribute('href')!
      if (href.endsWith('.webp')) expect(pictures).toContain(`/public${href}`)
      else if (href.startsWith('/guide/')) expect(slugs).toContain(href.slice('/guide/'.length))
      else expect(known).toContain(href.split('#')[0])
    }
  })

  it('lists all pages in the overview, which the main menu opens', async () => {
    const container = await openGuide('/guide')
    const list = [...container.querySelectorAll('.guide-pages a')]
    expect(list.map((link) => link.getAttribute('href'))).toEqual(slugs.map((s) => `/guide/${s}`))
    const menu = screen.getByRole('navigation', { name: 'Main' })
    expect(within(menu).getByRole('link', { name: 'Guide' })).toHaveAttribute('href', '/guide')
  })

  it('goes from page to page, and starts each one at the top', async () => {
    await openGuide('/guide')
    const user = userEvent.setup()
    await user.click(screen.getByRole('link', { name: 'Next Before you start' }))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Before you start')
    await user.click(screen.getByRole('link', { name: 'Next Install the model' }))
    expect(screen.getByRole('link', { name: 'Previous Before you start' })).toBeInTheDocument()
    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 0)
  })

  it.each(['nothing', '__proto__'])('says so when the page %s does not exist', async (slug) => {
    const router = createMemoryRouter(routes, { initialEntries: [`/guide/${slug}`] })
    render(<RouterProvider router={router} />)
    expect(await screen.findByRole('heading', { name: /not found/i })).toBeInTheDocument()
  })
})
