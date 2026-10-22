package com.possaas.inventory;

import com.possaas.products.ProductType;
import com.possaas.products.ProductUnit;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record InventoryResponse(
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
    Instant updatedAt
) {

  public static InventoryResponse from(Inventory inventory) {
    return from(inventory, List.of(), null);
  }

  public static InventoryResponse from(Inventory inventory, List<String> crossNumbers) {
    return from(inventory, crossNumbers, null);
  }

  public static InventoryResponse from(
      Inventory inventory,
      List<String> crossNumbers,
      com.possaas.storage.StorageLocationResponse location) {
    return new InventoryResponse(
        inventory.getProduct().getId(),
        inventory.getProduct().getBarcode(),
        inventory.getProduct().getName(),
        inventory.getProduct().getProductType(),
        inventory.getProduct().getUnit(),
        inventory.getProduct().getPurchasePrice(),
        inventory.getProduct().getSalePrice(),
        inventory.getProduct().getWholesalePrice(),
        inventory.getQuantity(),
        inventory.getProduct().getBrand(),
        inventory.getProduct().getPartNumber(),
        inventory.getProduct().getFitment(),
        inventory.getProduct().getShelf(),
        crossNumbers,
        location,
        inventory.getUpdatedAt());
  }
}
