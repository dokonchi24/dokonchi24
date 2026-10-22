package com.possaas.platform;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdatePlatformAccountRequest(
    @NotBlank @Size(max = 180) String name,
    @NotBlank @Size(max = 180) String ownerName,
    @Email @NotBlank @Size(max = 255) String ownerEmail,
    @Size(max = 32) String ownerPhone
) {}
