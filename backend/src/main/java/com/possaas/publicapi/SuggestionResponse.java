package com.possaas.publicapi;

import java.math.BigDecimal;

/** Подсказка в поиске: название товара, цена «от» и в скольких магазинах он есть. */
public record SuggestionResponse(String name, BigDecimal minPrice, int shopCount) {}
