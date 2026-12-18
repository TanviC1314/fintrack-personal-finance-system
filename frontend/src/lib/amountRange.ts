/**
 * True when amount bounds can match nothing because the smallest is above the largest.
 * Only used to warn: this comparison never takes part in any money arithmetic.
 */
export function isImpossibleAmountRange(minAmount: string, maxAmount: string): boolean {
  if (minAmount.trim() === '' || maxAmount.trim() === '') return false
  const min = Number(minAmount)
  const max = Number(maxAmount)
  if (!Number.isFinite(min) || !Number.isFinite(max)) return false
  return min > max
}
