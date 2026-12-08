import { describe, expect, it } from 'vitest'
import { dailyAllowance } from './dailyAllowance'

const march = (day: number) => new Date(2025, 2, day, 23, 30)

describe('dailyAllowance', () => {
  it('shares what is left over the remaining days, counting today', () => {
    expect(dailyAllowance(220, '2025-03', march(21))).toEqual({ perDay: 20, days: 11 })
    expect(dailyAllowance(15.25, '2025-03', march(31))).toEqual({ perDay: 15.25, days: 1 })
  })

  it('rounds down to a whole cent so the budget is never overshot', () => {
    expect(dailyAllowance(100, '2025-03', march(29))).toEqual({ perDay: 33.33, days: 3 })
    // 0.29 * 100 is 28.999999999999996 in floating point; no cent may be lost to that.
    expect(dailyAllowance(0.29, '2025-03', march(31))).toEqual({ perDay: 0.29, days: 1 })
  })

  it('knows how long February is', () => {
    expect(dailyAllowance(10, '2028-02', new Date(2028, 1, 28))).toEqual({ perDay: 5, days: 2 })
  })

  it('has nothing to say about other months', () => {
    expect(dailyAllowance(100, '2025-02', march(10))).toBeNull()
    expect(dailyAllowance(100, '2025-04', march(10))).toBeNull()
  })

  it('has nothing to say when there is nothing, or less than a cent a day, left', () => {
    expect(dailyAllowance(0, '2025-03', march(10))).toBeNull()
    expect(dailyAllowance(-5, '2025-03', march(10))).toBeNull()
    expect(dailyAllowance(0.02, '2025-03', march(1))).toBeNull()
  })
})
