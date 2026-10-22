package com.possaas.platform;

import jakarta.validation.constraints.Size;

public record UpdateStoreNicknameRequest(@Size(max = 120) String nickname) {}
