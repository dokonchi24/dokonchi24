package com.possaas.publicapi;

import java.math.BigDecimal;

/** «Хлеб — от 5 000, в 3 магазинах рядом»: цена сравнивается сама собой. */
public record PopularProductResponse(
    String name,
    BigDecimal minPrice,
    int shopCount,
    java.util.UUID cheapestStoreId,
    String cheapestStoreName
) {}
