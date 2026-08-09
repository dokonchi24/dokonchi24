package com.possaas.platform;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record UpdatePlanRequest(
    @NotBlank @Pattern(regexp = "FREE|PRO", message = "plan must be FREE or PRO") String plan
) {}
