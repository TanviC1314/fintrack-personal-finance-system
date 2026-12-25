import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ChangePasswordCard } from './ChangePasswordCard'

const CURRENT = 's3curePass'
const NEXT = 'n3wSecret1'

function problem(detail: string, status = 400, errors?: { field: string; message: string }[]) {
  return new Response(JSON.stringify({ title: 'Invalid request', detail, errors }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

async function fillIn(user: ReturnType<typeof userEvent.setup>, current: string, next: string, repeat = next) {
  await user.type(screen.getByLabelText('Current password'), current)
  await user.type(screen.getByLabelText('New password'), next)
  await user.type(screen.getByLabelText('Repeat new password'), repeat)
  await user.click(screen.getByRole('button', { name: 'Change password' }))
}

describe('ChangePasswordCard', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
  })

  it('sends the change to the API and confirms it', async () => {
    const user = userEvent.setup()
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }))

    render(<ChangePasswordCard />)
    await fillIn(user, CURRENT, NEXT)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/v1/users/me/password')
    expect(init.method).toBe('PUT')
    expect(JSON.parse(String(init.body))).toEqual({ currentPassword: CURRENT, newPassword: NEXT })
    expect(await screen.findByText(/Password changed/)).toBeInTheDocument()
  })

  it('empties the fields once the password has been changed', async () => {
    const user = userEvent.setup()
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }))

    render(<ChangePasswordCard />)
    await fillIn(user, CURRENT, NEXT)

    expect(await screen.findByText(/Password changed/)).toBeInTheDocument()
    expect(screen.getByLabelText('Current password')).toHaveValue('')
    expect(screen.getByLabelText('New password')).toHaveValue('')
    expect(screen.getByLabelText('Repeat new password')).toHaveValue('')
  })

  it('does not call the API when the two new passwords differ', async () => {
    const user = userEvent.setup()

    render(<ChangePasswordCard />)
    await fillIn(user, CURRENT, NEXT, 'n3wSecret2')

    expect(await screen.findByText('The two new passwords do not match')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('does not call the API when the new password breaks the rules', async () => {
    const user = userEvent.setup()

    render(<ChangePasswordCard />)
    await fillIn(user, CURRENT, 'nodigitshere')

    expect(await screen.findByText('New password must contain at least one digit')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('does not call the API when the new password is the current one', async () => {
    const user = userEvent.setup()

    render(<ChangePasswordCard />)
    await fillIn(user, CURRENT, CURRENT)

    expect(await screen.findByText('Choose a password you are not already using')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('shows the wrong current password on that field, and keeps the form', async () => {
    const user = userEvent.setup()
    fetchMock.mockResolvedValue(problem('Current password is incorrect'))

    render(<ChangePasswordCard />)
    await fillIn(user, 'wrongPass1', NEXT)

    expect(await screen.findByText('Current password is incorrect')).toBeInTheDocument()
    expect(screen.queryByText(/Password changed/)).not.toBeInTheDocument()
    expect(screen.getByLabelText('New password')).toHaveValue(NEXT)
  })

  it('shows a field message the server sends back', async () => {
    const user = userEvent.setup()
    fetchMock.mockResolvedValue(
      problem('Request validation failed', 400, [{ field: 'newPassword', message: 'New password must contain at least one digit' }]),
    )

    render(<ChangePasswordCard />)
    await fillIn(user, CURRENT, NEXT)

    expect(await screen.findByText('New password must contain at least one digit')).toBeInTheDocument()
  })

  it('reports a server failure without claiming the password changed', async () => {
    const user = userEvent.setup()
    fetchMock.mockResolvedValue(problem('An unexpected error occurred', 500))

    render(<ChangePasswordCard />)
    await fillIn(user, CURRENT, NEXT)

    expect(await screen.findByText('An unexpected error occurred')).toBeInTheDocument()
    expect(screen.queryByText(/Password changed/)).not.toBeInTheDocument()
  })
})
