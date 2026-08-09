package com.possaas.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegisterAccountRequest(
    @NotBlank @Email String email,
    // @NotBlank String phone,      // SMS flow — включить когда Eskiz аккаунт будет одобрен
    // @NotBlank @Size(min = 4, max = 6) String otp,
    @NotBlank String ownerName,
    @NotBlank String accountName,
    @NotBlank String storeName,
    String timezone,
    String storeEngine,
    @NotBlank @Size(min = 6) String password
) {}
