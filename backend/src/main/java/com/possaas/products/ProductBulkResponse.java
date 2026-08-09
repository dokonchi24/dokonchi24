package com.possaas.products;

import java.util.List;

public record ProductBulkResponse(
    int created,
    int skipped,
    List<RowError> errors
) {
  public record RowError(int row, String barcode, String reason) {}
}
