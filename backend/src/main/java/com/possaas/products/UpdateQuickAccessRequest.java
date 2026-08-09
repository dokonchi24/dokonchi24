package com.possaas.products;

import jakarta.validation.constraints.NotNull;

public record UpdateQuickAccessRequest(@NotNull Boolean quickAccess) {}
