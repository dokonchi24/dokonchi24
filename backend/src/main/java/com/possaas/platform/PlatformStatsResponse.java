package com.possaas.platform;

/**
 * Цифры для верхнего ряда админки. Показатели «за 30 дней» есть только там,
 * где в базе действительно хранится дата появления записи — придумывать
 * динамику для остальных нельзя.
 */
public record PlatformStatsResponse(
    long accounts,
    long activeAccounts,
    long stores,
    long members,
    long proAccounts,
    /** PRO-аккаунты, у которых оплата заканчивается в ближайшие 7 дней (или уже истекла). */
    long expiringAccounts,
    long newAccounts30Days,
    long newStores30Days,
    long newMembers30Days
) {}
