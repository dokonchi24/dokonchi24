package com.possaas.platform;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import java.time.LocalDate;

/**
 * Полное состояние подписки, а не частичное изменение: {@code paidUntil == null} означает
 * «бессрочно», поэтому клиент обязан присылать текущую дату, если не хочет её сбросить.
 * Для плана FREE дата игнорируется и всегда обнуляется.
 */
public record UpdatePlanRequest(
    @NotBlank @Pattern(regexp = "FREE|PRO", message = "plan must be FREE or PRO") String plan,
    LocalDate paidUntil
) {}
