package com.possaas.orders;

import jakarta.validation.constraints.NotNull;

public record UpdateCustomerOrderStatusRequest(@NotNull CustomerOrderStatus status) {
}
