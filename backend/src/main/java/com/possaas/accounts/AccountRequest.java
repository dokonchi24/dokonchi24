package com.possaas.accounts;

import jakarta.validation.constraints.NotBlank;

public record AccountRequest(@NotBlank String name) {
}
