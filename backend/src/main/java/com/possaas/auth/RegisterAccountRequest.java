package com.possaas.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegisterAccountRequest(
    @NotBlank @Email String email,
    // @NotBlank String phone,      // SMS flow — включить когда Eskiz аккаунт будет одобрен
    // @NotBlank @Size(min = 4, max = 6) String otp,
    @NotBlank String ownerName,
    /**
     * Телефон представителя магазина: по ТЗ это его обязательное поле при регистрации.
     * Вход пока остаётся по email и паролю — вход по SMS ждёт подключения шлюза.
     */
    @Size(max = 32) String phone,
    @NotBlank String accountName,
    @NotBlank String storeName,
    String timezone,
    String storeEngine,
    @NotBlank @Size(min = 6) String password
) {}
