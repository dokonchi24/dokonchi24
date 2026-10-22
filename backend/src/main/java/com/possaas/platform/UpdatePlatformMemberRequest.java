package com.possaas.platform;

import com.possaas.users.UserRole;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public record UpdatePlatformMemberRequest(
    @NotBlank @Size(max = 180) String name,
    @Email @NotBlank @Size(max = 255) String email,
    @Size(max = 32) String phone,
    @NotNull UserRole role,
    UUID storeId,
    boolean active
) {}
