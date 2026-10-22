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
    BigDecimal wholesalePrice,
    boolean active,
    boolean quickAccess,
    String brand,
    String partNumber,
    String fitment,
    String shelf,
    List<String> crossNumbers,
    com.possaas.storage.StorageLocationResponse location,
    Instant createdAt,
    Instant updatedAt
) {

  public static ProductResponse from(Product product) {
    return from(product, List.of(), null);
  }

  public static ProductResponse from(Product product, List<String> crossNumbers) {
    return from(product, crossNumbers, null);
  }

  public static ProductResponse from(
      Product product,
      List<String> crossNumbers,
      com.possaas.storage.StorageLocationResponse location) {
    return new ProductResponse(
        product.getId(),
        product.getStore().getId(),
        product.getBarcode(),
        product.getName(),
        product.getProductType(),
        product.getUnit(),
        product.getPurchasePrice(),
        product.getSalePrice(),
        product.getWholesalePrice(),
        product.isActive(),
        product.isQuickAccess(),
        product.getBrand(),
        product.getPartNumber(),
        product.getFitment(),
        product.getShelf(),
        crossNumbers,
        location,
        product.getCreatedAt(),
        product.getUpdatedAt());
  }
}
