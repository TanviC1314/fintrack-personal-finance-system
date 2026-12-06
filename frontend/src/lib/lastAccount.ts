const KEY = 'fintrack.lastAccountId'

/**
 * Remembers which account the user last added a transaction to, so the form can start there. Only the id is kept,
 * and it is used only if it is one of the signed-in user's own accounts, so a stale or foreign id changes nothing.
 * Storage can be unavailable, so every access is guarded.
 */
export const lastAccount = {
  get(): string | null {
    try {
      return window.localStorage.getItem(KEY)
    } catch {
      return null
    }
  },
  set(id: string) {
    try {
      window.localStorage.setItem(KEY, id)
    } catch {
      // Ignore: the form just starts on the first account next time.
    }
  },
  /** The remembered account if it is still among `accounts`, otherwise the first one. */
  pick(accounts: { id: string }[]): string {
    const remembered = this.get()
    return accounts.find((a) => a.id === remembered)?.id ?? accounts[0]?.id ?? ''
  },
}
