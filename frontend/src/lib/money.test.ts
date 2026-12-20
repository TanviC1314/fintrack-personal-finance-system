import { describe, expect, it } from 'vitest'
import { MONEY_PATTERN, moneyInputValue, parseMoney } from './money'

describe('moneyInputValue', () => {
  it('always shows two decimals, so a prefilled amount is a valid money input', () => {
    expect(moneyInputValue(300)).toBe('300.00')
    expect(moneyInputValue(12.5)).toBe('12.50')
    expect(moneyInputValue(0.07)).toBe('0.07')
  })

  it('produces text the money field accepts and reads back as the same amount', () => {
    for (const amount of [1, 9.99, 150.5, 1234.05]) {
      const text = moneyInputValue(amount)
      expect(text).toMatch(MONEY_PATTERN)
      expect(parseMoney(text)).toBe(amount)
    }
  })
})
