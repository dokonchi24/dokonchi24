package com.possaas.auth;

import jakarta.validation.constraints.NotBlank;

public record SendOtpRequest(@NotBlank String phone) {}
