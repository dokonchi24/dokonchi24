package com.possaas.platform;

import com.possaas.stores.StoreEngine;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record PlatformStoreRequest(
    @NotBlank @Size(max = 180) String name,
    @Size(max = 255) String address,
    @Size(max = 64) String timezone,
    @NotNull StoreEngine engine,
    @Pattern(regexp = "ACTIVE|BLOCKED|ARCHIVED") String status
) {}
