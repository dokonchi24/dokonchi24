package com.possaas.products;

import java.util.UUID;

/** Назначение адреса детали одним запросом с кассы. rackId = null очищает адрес. */
public record UpdateProductLocationRequest(UUID rackId, Short level, Short cell) {
}
