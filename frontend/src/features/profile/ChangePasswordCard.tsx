import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { authApi } from '../../api/auth'
import { ApiError, describeError } from '../../api/client'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { TextField } from '../../components/ui/Field'
import { changePasswordSchema, type ChangePasswordForm } from './schemas'

const FIELDS = ['currentPassword', 'newPassword'] as const

function isFormField(field: string): field is (typeof FIELDS)[number] {
  return (FIELDS as readonly string[]).includes(field)
}

/** Lets the signed-in user replace their password, proving they know the current one. */
export function ChangePasswordCard() {
  const [formError, setFormError] = useState<string | null>(null)
  const [changed, setChanged] = useState(false)
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordForm>({ resolver: zodResolver(changePasswordSchema) })

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    setChanged(false)
    try {
      await authApi.changePassword({ currentPassword: values.currentPassword, newPassword: values.newPassword })
      // Nothing of the old or new password is kept on screen once it has been changed.
      reset()
      setChanged(true)
    } catch (error) {
      if (error instanceof ApiError && error.fieldErrors.length > 0) {
        for (const { field, message } of error.fieldErrors) {
          if (isFormField(field)) setError(field, { message })
        }
      } else if (error instanceof ApiError && error.status === 400 && /current password/i.test(error.message)) {
        // The server checked the old password and it did not match.
        setError('currentPassword', { message: error.message })
      } else {
        setFormError(describeError(error))
      }
    }
  })

  return (
    <Card title="Password">
      <form onSubmit={onSubmit} noValidate aria-label="Change password" className="space-y-4">
        {formError && <Alert>{formError}</Alert>}
        {changed && <Alert kind="success">Password changed. Use the new one the next time you sign in.</Alert>}
        <TextField
          id="current-password"
          label="Current password"
          type="password"
          autoComplete="current-password"
          error={errors.currentPassword?.message}
          {...register('currentPassword')}
        />
        <TextField
          id="new-password"
          label="New password"
          type="password"
          autoComplete="new-password"
          hint="8 to 72 characters, with at least one letter and one digit."
          error={errors.newPassword?.message}
          {...register('newPassword')}
        />
        <TextField
          id="confirm-password"
          label="Repeat new password"
          type="password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <Button type="submit" loading={isSubmitting}>
          Change password
        </Button>
        <p className="text-xs text-slate-500">
          You stay signed in on this device. Anywhere already signed in keeps its access until that session expires.
        </p>
      </form>
    </Card>
  )
}
