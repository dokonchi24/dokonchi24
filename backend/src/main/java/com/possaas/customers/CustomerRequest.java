package com.possaas.customers;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CustomerRequest(
    @NotBlank @Size(max = 180) String fullName,
    @NotBlank @Size(max = 32) String phone,
    @Size(max = 2000) String notes,
    boolean smsConsent
) {}
