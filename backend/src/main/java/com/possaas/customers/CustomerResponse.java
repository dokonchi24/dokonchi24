package com.possaas.customers;

import java.time.Instant;
import java.util.UUID;

public record CustomerResponse(
    UUID id,
    String fullName,
    String phone,
    String notes,
    boolean smsConsent,
    boolean wholesale,
    java.math.BigDecimal creditLimit,
    boolean active,
    Instant createdAt
) {
  public static CustomerResponse from(Customer customer) {
    return new CustomerResponse(
        customer.getId(),
        customer.getFullName(),
        customer.getPhone(),
        customer.getNotes(),
        customer.isSmsConsent(),
        customer.isWholesale(),
        customer.getCreditLimit(),
        customer.isActive(),
        customer.getCreatedAt());
  }
}
