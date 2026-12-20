import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { WetSpaConcept } from '../components/WetSpaConcept'
import { GRID, buildCatchment, flowPath, unitResponse } from '../components/wetspaConceptModel'

describe('WetSpa concept figure', () => {
  it('is a labelled image that can be paused and played', async () => {
    render(<WetSpaConcept />)
    const img = screen.getByRole('img', { name: /fully distributed wetspa/i })
    expect(img).not.toHaveClass('paused')
    await userEvent.click(screen.getByRole('button', { name: 'Pause animation' }))
    expect(img).toHaveClass('paused')
    await userEvent.click(screen.getByRole('button', { name: 'Play animation' }))
    expect(img).not.toHaveClass('paused')
  })

  it('drains every grid cell to the single outlet', () => {
    const catchment = buildCatchment()
    expect(catchment.cells).toHaveLength(GRID * GRID)
    expect(catchment.cells[catchment.outlet]!.acc).toBe(GRID * GRID)
    for (let c = 0; c < catchment.cells.length; c++) {
      expect(flowPath(catchment, c).at(-1)).toBe(catchment.outlet)
    }
  })

  it('uses a unit response that integrates to about one', () => {
    let area = 0
    for (let t = 0.01; t < 200; t += 0.01) area += unitResponse(t, 6, 2.5) * 0.01
    expect(area).toBeCloseTo(1, 2)
  })
})
