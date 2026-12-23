import { screen } from '@testing-library/react'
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
