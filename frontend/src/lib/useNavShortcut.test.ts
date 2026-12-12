import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mockNavigate = vi.fn()
vi.mock('react-router-dom', () => ({ useNavigate: () => mockNavigate }))

// Import after mock so the hook picks up the mocked useNavigate.
// eslint-disable-next-line import/first
import { useNavShortcut } from './useNavShortcut'

describe('useNavShortcut', () => {
  beforeEach(() => mockNavigate.mockClear())
  afterEach(() => { document.body.innerHTML = '' })

  it('navigates to the target when the key is pressed and no input is focused', () => {
    renderHook(() => useNavShortcut('n', '/transactions/new'))

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true }))

    expect(mockNavigate).toHaveBeenCalledWith('/transactions/new')
  })

  it('does nothing when the focused element is an input', () => {
    const input = document.createElement('input')
    document.body.appendChild(input)
    renderHook(() => useNavShortcut('n', '/transactions/new'))

    input.focus()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true }))

    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('does nothing when the focused element is a textarea', () => {
    const textarea = document.createElement('textarea')
    document.body.appendChild(textarea)
    renderHook(() => useNavShortcut('n', '/transactions/new'))

    textarea.focus()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true }))

    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('does nothing when a different key is pressed', () => {
    renderHook(() => useNavShortcut('n', '/transactions/new'))

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))

    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('does nothing when ctrl is held down', () => {
    renderHook(() => useNavShortcut('n', '/transactions/new'))

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', ctrlKey: true, bubbles: true }))

    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('removes the listener when the component unmounts', () => {
    const { unmount } = renderHook(() => useNavShortcut('n', '/transactions/new'))
    unmount()

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true }))

    expect(mockNavigate).not.toHaveBeenCalled()
  })
})
