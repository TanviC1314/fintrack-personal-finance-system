package com.fintrack.user.controller;

import com.fintrack.security.AuthenticatedUser;
import com.fintrack.user.dto.ChangePasswordRequest;
import com.fintrack.user.dto.UserResponse;
import com.fintrack.user.service.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Users", description = "The signed-in user.")
@RestController
@RequestMapping("/api/v1/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @Operation(summary = "Get the signed-in user's profile")
    @GetMapping("/me")
    public UserResponse currentUser(@AuthenticationPrincipal AuthenticatedUser caller) {
        return UserResponse.from(userService.getById(caller.id()));
    }

    /**
     * Changes the caller's own password. The account is taken from the bearer token, so this endpoint
     * cannot touch anybody else's. Sending the wrong current password, or the password already in use,
     * is answered with 400. Tokens already issued stay valid until they expire.
     */
    @Operation(summary = "Change the signed-in user's password")
    @PutMapping("/me/password")
    public ResponseEntity<Void> changePassword(
            @AuthenticationPrincipal AuthenticatedUser caller, @Valid @RequestBody ChangePasswordRequest request) {
        userService.changePassword(caller.id(), request);
        return ResponseEntity.noContent().build();
    }
}
