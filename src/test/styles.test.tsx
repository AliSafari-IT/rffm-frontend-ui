import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it } from 'vitest'
import css from '../styles.css?raw'
import { fakeApi, open } from './fakeApi'

let style: HTMLStyleElement

beforeEach(() => {
  style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
})

afterEach(() => style.remove())

/** The rules outside @media blocks. */
const rules = () => [...style.sheet!.cssRules].filter((r) => r instanceof CSSStyleRule)

it('never gives one class two different values for the same property', () => {
  const seen = new Map<string, string>()
  const clashes: string[] = []
  for (const rule of rules()) {
    for (const selector of rule.selectorText.split(/,(?![^(]*\))/)) {
      // Plain elements such as h2 share a first rule and then get their own.
      if (!selector.includes('.')) continue
      for (const property of rule.style) {
        const key = `${selector.trim()} { ${property} }`
        const value = rule.style.getPropertyValue(property)
        const earlier = seen.get(key)
        if (earlier !== undefined && earlier !== value) {
          clashes.push(`${key}: ${earlier}, later ${value}`)
        }
        seen.set(key, value)
      }
    }
  }
  expect(seen.size).toBeGreaterThan(500)
  // Two parts of the site probably use the same class name. Give the newer one its own name.
  expect(clashes).toEqual([])
})

it('keeps the numbers of the stages on the home page round', () => {
  fakeApi({})
  open('/')
  const number = screen.getByText('8', { selector: '.stage-n' })
  const { width, height, display } = getComputedStyle(number)
  expect({ width, height, display }).toEqual({ width: '32px', height: '32px', display: 'grid' })
})

it.each([
  '/',
  '/models/rffm',
  '/calibration',
  '/explorer',
  '/map',
  '/scenarios',
  '/studies/s1',
  '/studies/s1/new-experiment',
  '/experiments/e1',
  '/analyses/a1',
  '/runs',
  '/runs/new-calibration',
  '/runs/run-1',
  '/guide',
  '/account',
  '/account/computer',
  '/people',
  '/sign-in',
  '/nothing-here',
])('gives %s the same width as every other page', async (path) => {
  fakeApi({})
  open(path)
  const heading = await screen.findByRole('heading', { level: 1 })
  const page = heading.closest('.page')!
  expect(getComputedStyle(page).maxWidth).toBe('1080px')
})

it('closes the menu of a phone when a page opens', async () => {
  fakeApi({})
  const router = open('/map')
  // The button only shows on a narrow screen, which this test does not have.
  const button = screen.getByText('Menu')
  expect(button).toHaveAttribute('aria-expanded', 'false')
  await userEvent.click(button)
  expect(button).toHaveAttribute('aria-expanded', 'true')
  await router.navigate('/scenarios')
  await waitFor(() => expect(button).toHaveAttribute('aria-expanded', 'false'))
  await router.navigate(-1)
  await waitFor(() => expect(router.state.location.pathname).toBe('/map'))
  expect(await screen.findByRole('heading', { level: 1, name: 'Map' })).toBeInTheDocument()
  expect(button).toHaveAttribute('aria-expanded', 'false')
})
