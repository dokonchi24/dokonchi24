package com.possaas.products;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record ProductResponse(
    UUID id,
    UUID storeId,
    String barcode,
    String name,
    ProductType productType,
    ProductUnit unit,
    BigDecimal purchasePrice,
    BigDecimal salePrice,
    boolean active,
    boolean quickAccess,
    String brand,
    String partNumber,
    String fitment,
    String shelf,
    List<String> crossNumbers,
    Instant createdAt,
    Instant updatedAt
) {

  public static ProductResponse from(Product product) {
    return from(product, List.of());
  }

  public static ProductResponse from(Product product, List<String> crossNumbers) {
    return new ProductResponse(
        product.getId(),
        product.getStore().getId(),
        product.getBarcode(),
        product.getName(),
        product.getProductType(),
        product.getUnit(),
        product.getPurchasePrice(),
        product.getSalePrice(),
        product.isActive(),
        product.isQuickAccess(),
        product.getBrand(),
        product.getPartNumber(),
        product.getFitment(),
        product.getShelf(),
        crossNumbers,
        product.getCreatedAt(),
        product.getUpdatedAt());
  }
}
