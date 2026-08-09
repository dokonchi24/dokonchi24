package com.possaas.products;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

public record ProductBulkArchiveRequest(
    @NotEmpty @Size(max = 100) List<@NotNull UUID> productIds,
    @NotNull @Min(1) Integer confirmationCount) {
}
