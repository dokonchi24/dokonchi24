package com.possaas.publicapi;

import com.possaas.inventory.Inventory;
import java.math.BigDecimal;
import java.util.UUID;

/**
 * Товар на витрине. Закупочную цену, прибыль и прочую внутреннюю кухню наружу не отдаём —
 * только то, что покупатель и так увидел бы на ценнике.
 */
public record PublicProductResponse(
    UUID productId,
    String name,
    String barcode,
    String brand,
    String partNumber,
    String fitment,
    BigDecimal salePrice,
    BigDecimal quantity,
    boolean inStock
) {

  public static PublicProductResponse from(Inventory inventory) {
    var product = inventory.getProduct();
    return new PublicProductResponse(
        product.getId(),
        product.getName(),
        product.getBarcode(),
        product.getBrand(),
        product.getPartNumber(),
        product.getFitment(),
        product.getSalePrice(),
        inventory.getQuantity(),
        inventory.getQuantity().signum() > 0);
  }
}
