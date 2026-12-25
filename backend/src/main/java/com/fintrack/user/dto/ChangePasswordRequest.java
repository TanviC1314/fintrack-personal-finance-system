package com.fintrack.user.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * A password change for the signed-in user. The current password is required so that a stolen
 * access token alone cannot lock the owner out of their own money.
 *
 * @param currentPassword the password the account has now
 * @param newPassword     the replacement, held to the same rules as registration
 */
public record ChangePasswordRequest(

        @NotBlank(message = "Current password is required")
        @Size(max = 72, message = "Current password must be at most 72 characters")
        String currentPassword,

        // BCrypt only uses the first 72 bytes, so longer passwords are rejected rather than silently truncated.
        @NotBlank(message = "New password is required")
        @Size(min = 8, max = 72, message = "New password must be between 8 and 72 characters")
        @Pattern(regexp = "^(?=.*[A-Za-z])(?=.*\\d).*$", message = "New password must contain at least one letter and one digit")
        String newPassword) {
}
