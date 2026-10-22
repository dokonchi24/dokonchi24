package com.possaas.platform;

import com.possaas.users.UserRole;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public record CreatePlatformMemberRequest(
    @NotBlank @Size(max = 180) String name,
    @Email @NotBlank @Size(max = 255) String email,
    @Size(min = 8, max = 72) String password,
    @NotNull UserRole role,
    UUID storeId
) {}
