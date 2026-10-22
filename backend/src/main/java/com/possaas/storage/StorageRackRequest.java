package com.possaas.storage;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record StorageRackRequest(
    @NotBlank @Size(max = 16) String code,
    @Size(max = 64) String name,
    @NotNull @Min(1) @Max(20) Short levels,
    @NotNull @Min(1) @Max(20) Short cells,
    @Size(max = 16) String color,
    Integer sortOrder
) {
}
