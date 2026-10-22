package com.possaas.inventory;

import com.possaas.products.ProductType;
import com.possaas.products.ProductUnit;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Позиция выдачи поиска по артикулу: та же InventoryResponse плюс сведения о совпадении. */
public record PartsSearchItemResponse(
    UUID productId,
    String barcode,
    String name,
    ProductType productType,
    ProductUnit unit,
    BigDecimal purchasePrice,
    BigDecimal salePrice,
    BigDecimal wholesalePrice,
    BigDecimal quantity,
    String brand,
    String partNumber,
    String fitment,
    String shelf,
    List<String> crossNumbers,
    com.possaas.storage.StorageLocationResponse location,
    Instant updatedAt,
    PartMatchType matchType,
    String matchedNumber
) {

  public static PartsSearchItemResponse from(
      InventoryResponse item,
      PartMatchType matchType,
      String matchedNumber) {
    return new PartsSearchItemResponse(
        item.productId(),
        item.barcode(),
        item.name(),
        item.productType(),
        item.unit(),
        item.purchasePrice(),
        item.salePrice(),
        item.wholesalePrice(),
        item.quantity(),
        item.brand(),
        item.partNumber(),
        item.fitment(),
        item.shelf(),
        item.crossNumbers(),
        item.location(),
        item.updatedAt(),
        matchType,
        matchedNumber);
  }
}
