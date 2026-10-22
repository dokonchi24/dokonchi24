package com.possaas.products;

import com.possaas.inventory.Inventory;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record ProductCatalogItemResponse(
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
    BigDecimal quantity,
    String brand,
    String partNumber,
    String fitment,
    String shelf,
    List<String> crossNumbers,
    com.possaas.storage.StorageLocationResponse location,
    Instant createdAt,
    Instant updatedAt
) {
  public static ProductCatalogItemResponse from(Inventory inventory, List<String> crossNumbers) {
    return from(inventory, crossNumbers, null);
  }

  public static ProductCatalogItemResponse from(
      Inventory inventory,
      List<String> crossNumbers,
      com.possaas.storage.StorageLocationResponse location) {
    Product product = inventory.getProduct();
    return new ProductCatalogItemResponse(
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
        inventory.getQuantity(),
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
