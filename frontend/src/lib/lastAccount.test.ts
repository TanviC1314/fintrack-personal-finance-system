import { beforeEach, describe, expect, it } from 'vitest'
import { lastAccount } from './lastAccount'

const accounts = [{ id: 'a1' }, { id: 'a2' }]

describe('lastAccount', () => {
  beforeEach(() => window.localStorage.clear())

  it('falls back to the first account when nothing is remembered', () => {
    expect(lastAccount.pick(accounts)).toBe('a1')
  })

  it('returns the remembered account when it still exists', () => {
    lastAccount.set('a2')
    expect(lastAccount.pick(accounts)).toBe('a2')
  })

  it('ignores a remembered id that is not one of the given accounts', () => {
    lastAccount.set('someone-elses')
    expect(lastAccount.pick(accounts)).toBe('a1')
  })

  it('returns an empty id when there are no accounts', () => {
    expect(lastAccount.pick([])).toBe('')
  })
})
