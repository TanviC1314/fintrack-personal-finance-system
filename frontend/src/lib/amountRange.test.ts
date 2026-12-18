import { describe, expect, it } from 'vitest'
import { isImpossibleAmountRange } from './amountRange'

describe('isImpossibleAmountRange', () => {
  it('is quiet while either bound is empty', () => {
    expect(isImpossibleAmountRange('', '')).toBe(false)
    expect(isImpossibleAmountRange('100', '')).toBe(false)
    expect(isImpossibleAmountRange('', '10')).toBe(false)
    expect(isImpossibleAmountRange('  ', '10')).toBe(false)
  })

  it('is quiet when the bounds can match something', () => {
    expect(isImpossibleAmountRange('10', '100')).toBe(false)
    expect(isImpossibleAmountRange('0', '0')).toBe(false)
  })

  it('treats equal bounds as a range that matches an exact amount', () => {
    expect(isImpossibleAmountRange('20.00', '20')).toBe(false)
  })

  it('flags a smallest amount above the largest, including by cents', () => {
    expect(isImpossibleAmountRange('100', '50')).toBe(true)
    expect(isImpossibleAmountRange('20.01', '20.00')).toBe(true)
  })

  it('stays quiet on text that is not a number, leaving the field to say so', () => {
    expect(isImpossibleAmountRange('lots', '5')).toBe(false)
    expect(isImpossibleAmountRange('5', 'none')).toBe(false)
  })
})
