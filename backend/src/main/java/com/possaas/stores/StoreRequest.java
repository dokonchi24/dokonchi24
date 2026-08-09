package com.possaas.stores;

import jakarta.validation.constraints.NotBlank;

public record StoreRequest(
    @NotBlank String name,
    String address,
    String timezone,
    StoreEngine engine
) {
}
