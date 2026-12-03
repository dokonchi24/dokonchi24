package com.possaas.publicapi;

import java.math.BigDecimal;
import java.util.List;

/** Один магазин как вариант закрыть весь список покупок. */
public record BasketShopResponse(
    PublicStoreResponse store,
    Double distanceKm,
    /** Найденные позиции с самой дешёвой подходящей ценой в этом магазине. */
    List<BasketLineResponse> found,
    /** Из чего список состоит, но чего здесь нет. */
    List<String> missing,
    BigDecimal itemsAmount,
    boolean complete,
    boolean deliveryEnabled,
    boolean pickupEnabled,
    BigDecimal deliveryFee
) {}
