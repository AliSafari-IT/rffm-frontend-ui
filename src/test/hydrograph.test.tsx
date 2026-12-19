import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { linePath, niceTicks } from '../components/chartMath'
import { Hydrograph } from '../components/Hydrograph'

describe('niceTicks', () => {
  it('covers the maximum with round steps', () => {
    expect(niceTicks(0.87)).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1])
    expect(niceTicks(43)).toEqual([0, 10, 20, 30, 40, 50])
    expect(niceTicks(0)).toEqual([0, 1])
  })
})

describe('linePath', () => {
  it('moves to the first point and draws lines to the rest', () => {
    expect(
      linePath(
        [1, 2],
        (i) => i * 10,
        (v) => 100 - v,
      ),
    ).toBe('M0.0,99.0L10.0,98.0')
  })
})

describe('Hydrograph', () => {
  it('draws one line per series and a labelled chart', () => {
    render(
      <Hydrograph
        title="Test chart"
        time={['2001-01-01', '2001-01-02', '2001-01-03']}
        rain={[0, 5, 1]}
        lines={[
          { id: 'a', label: 'Run A', values: [0.1, 0.4, 0.2], color: '#000' },
          { id: 'b', label: 'Run B', values: [0.1, 0.3, 0.3], color: '#f00', dashed: true },
        ]}
      />,
    )
    expect(screen.getByRole('img', { name: 'Test chart' })).toBeInTheDocument()
    expect(screen.getByTestId('line-a').getAttribute('d')).toMatch(/^M.*L.*L/)
    expect(screen.getByTestId('line-b')).toHaveAttribute('stroke-dasharray', '5 4')
    expect(screen.getByText('Run B')).toBeInTheDocument()

    // the day slider reads out the values of a day without a pointer
    const day = screen.getByRole('slider', { name: 'Day' })
    fireEvent.change(day, { target: { value: '1' } })
    expect(day).toHaveAttribute('aria-valuetext', '2001-01-02')
    expect(screen.getByText(/rain 5\.0 mm/)).toBeInTheDocument()
    expect(screen.getByText(/Run A 0\.400/)).toBeInTheDocument()
  })
})
