import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { linePath, niceTicks, thin, timeTicks } from '../components/chartMath'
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

describe('linePath with gaps', () => {
  it('breaks the line at missing values and shows a lone value as a dot', () => {
    const path = linePath(
      [1, 2, null, 4, null],
      (i) => i,
      (v) => v,
    )
    expect(path).toBe('M0.0,1.0L1.0,2.0M3.0,4.0h0.1')
  })
})

describe('thin', () => {
  it('keeps short series whole', () => {
    expect(thin([3, 1, 2], 10)).toEqual([0, 1, 2])
  })

  it('keeps every peak, low and gap of a long series', () => {
    const values: (number | null)[] = Array.from({ length: 100_000 }, () => 1)
    values[54_321] = 99
    values[70_000] = 0
    values.fill(null, 20_000, 30_000)
    const keep = thin(values, 100)
    expect(keep.length).toBeLessThanOrEqual(200)
    expect(keep).toContain(54_321)
    expect(keep).toContain(70_000)
    expect(keep.some((i) => values[i] === null)).toBe(true)
    expect(keep).toEqual([...keep].sort((a, b) => a - b))
  })
})

describe('timeTicks', () => {
  const steps = (start: string, n: number, hours: number) =>
    Array.from({ length: n }, (_, i) =>
      new Date(Date.parse(`${start}T00:00Z`) + i * hours * 3_600_000)
        .toISOString()
        .slice(0, hours < 24 ? 16 : 10)
        .replace('T', ' '),
    )
  const labels = (time: string[]) => timeTicks(time).map((t) => t.label)

  it('names no days in a monthly series', () => {
    expect(labels(['2001-01', '2001-02'])).toEqual(['Jan 2001', 'Feb'])
    expect(labels(['2001-01'])).toEqual(['Jan 2001'])
  })

  it('labels days, months or years, by the length of the run', () => {
    expect(labels(steps('2001-10-01', 72, 1))).toEqual(['1 Oct 2001', '2 Oct', '3 Oct'])
    expect(labels(steps('2001-10-01', 120, 24))).toEqual(['Oct 2001', 'Nov', 'Dec', 'Jan 2002'])
    expect(labels(steps('1999-01-01', 4018, 24))).toEqual([
      'Jan 1999',
      ...Array.from({ length: 10 }, (_, i) => String(2000 + i)),
    ])
  })

  it('never crowds the axis', () => {
    for (const days of [1, 20, 45, 70, 400, 800, 2000, 9000, 20_000]) {
      expect(timeTicks(steps('1950-03-20', days, 24)).length).toBeLessThanOrEqual(14)
    }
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
