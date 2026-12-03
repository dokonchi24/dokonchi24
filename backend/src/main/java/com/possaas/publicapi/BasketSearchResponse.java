package com.possaas.publicapi;

import java.util.List;

public record BasketSearchResponse(
    List<String> items,
    /** Сначала магазины, где есть весь список, затем по сумме и расстоянию. */
    List<BasketShopResponse> shops
) {}
