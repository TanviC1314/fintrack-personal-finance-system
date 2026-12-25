import { z } from 'zod'

// These mirror the rules PUT /users/me/password enforces, so a user sees the problem
// before a round trip. The backend stays the authority; its messages win if it disagrees.
export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, 'Enter your current password')
      .max(72, 'Password must be at most 72 characters'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(72, 'New password must be at most 72 characters')
      .regex(/[A-Za-z]/, 'New password must contain at least one letter')
      .regex(/\d/, 'New password must contain at least one digit'),
    confirmPassword: z.string().min(1, 'Repeat the new password'),
  })
  .refine((values) => values.newPassword !== values.currentPassword, {
    path: ['newPassword'],
    message: 'Choose a password you are not already using',
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'The two new passwords do not match',
  })

export type ChangePasswordForm = z.infer<typeof changePasswordSchema>
