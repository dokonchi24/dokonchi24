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
    BigDecimal quantity,
    String brand,
    String partNumber,
    String fitment,
    String shelf,
    List<String> crossNumbers,
    Instant updatedAt
) {

  public static InventoryResponse from(Inventory inventory) {
    return from(inventory, List.of());
  }

  public static InventoryResponse from(Inventory inventory, List<String> crossNumbers) {
    return new InventoryResponse(
        inventory.getProduct().getId(),
        inventory.getProduct().getBarcode(),
        inventory.getProduct().getName(),
        inventory.getProduct().getProductType(),
        inventory.getProduct().getUnit(),
        inventory.getProduct().getPurchasePrice(),
        inventory.getProduct().getSalePrice(),
        inventory.getQuantity(),
        inventory.getProduct().getBrand(),
        inventory.getProduct().getPartNumber(),
        inventory.getProduct().getFitment(),
        inventory.getProduct().getShelf(),
        crossNumbers,
        inventory.getUpdatedAt());
  }
}
