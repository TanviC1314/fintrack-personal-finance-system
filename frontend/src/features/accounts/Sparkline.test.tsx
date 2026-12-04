import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Sparkline } from './Sparkline'

describe('Sparkline', () => {
  it('renders nothing when fewer than 2 values are given', () => {
    const { container } = render(<Sparkline values={[]} />)
    expect(container.querySelector('svg')).toBeNull()

    const { container: c2 } = render(<Sparkline values={[100]} />)
    expect(c2.querySelector('svg')).toBeNull()
  })

  it('renders an SVG with a path when given two or more values', () => {
    const { container } = render(<Sparkline values={[100, 150, 120]} />)
    const svg = container.querySelector('svg')
    expect(svg).not.toBeNull()
    expect(svg?.querySelector('path')).not.toBeNull()
  })

  it('uses green for an upward trend', () => {
    const { container } = render(<Sparkline values={[100, 200]} />)
    expect(container.querySelector('path')?.getAttribute('stroke')).toBe('#16a34a')
  })

  it('uses red for a downward trend', () => {
    const { container } = render(<Sparkline values={[200, 100]} />)
    expect(container.querySelector('path')?.getAttribute('stroke')).toBe('#dc2626')
  })

  it('uses slate for a flat line', () => {
    const { container } = render(<Sparkline values={[100, 100, 100]} />)
    expect(container.querySelector('path')?.getAttribute('stroke')).toBe('#94a3b8')
  })

  it('renders correctly when all values are zero', () => {
    const { container } = render(<Sparkline values={[0, 0, 0]} />)
    expect(container.querySelector('svg')).not.toBeNull()
  })
})
