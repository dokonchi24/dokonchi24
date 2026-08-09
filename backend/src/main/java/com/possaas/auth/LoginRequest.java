package com.possaas.auth;

import jakarta.validation.constraints.NotBlank;

public record LoginRequest(
    @NotBlank String email,
    // @NotBlank String phone,  // SMS flow — включить когда Eskiz аккаунт будет одобрен
    @NotBlank String password
) {}
