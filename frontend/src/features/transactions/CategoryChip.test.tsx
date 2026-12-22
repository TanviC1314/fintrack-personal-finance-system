import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CategoryChip } from './CategoryChip'

describe('CategoryChip', () => {
  it('shows the category name as a pill', () => {
    render(<CategoryChip name="Food & Drink" />)
    expect(screen.getByText('Food & Drink')).toBeInTheDocument()
  })

  it('shows a muted No category pill when name is null', () => {
    render(<CategoryChip name={null} />)
    expect(screen.getByText('No category')).toBeInTheDocument()
  })

  it('shows a muted No category pill when name is undefined', () => {
    render(<CategoryChip name={undefined} />)
    expect(screen.getByText('No category')).toBeInTheDocument()
  })
})
