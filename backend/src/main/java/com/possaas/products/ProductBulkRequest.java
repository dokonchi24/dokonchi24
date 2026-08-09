package com.possaas.products;

import java.math.BigDecimal;
import java.util.List;

public record ProductBulkRequest(List<Row> rows) {
  public record Row(
      String barcode,
      String name,
      String productType,  // PIECE | WEIGHT
      String unit,         // PCS | KG | G | L
      BigDecimal purchasePrice,
      BigDecimal salePrice,
      BigDecimal initialStock  // optional, set in inventory after creation
  ) {}
}
