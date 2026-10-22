package com.possaas.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record ForgotPasswordRequest(
    @NotBlank @Email String email,
    @Pattern(regexp = "uz|ru|en") String language
) {}
