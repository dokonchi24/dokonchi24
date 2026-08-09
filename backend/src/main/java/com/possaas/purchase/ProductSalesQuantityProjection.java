package com.possaas.purchase;

import java.math.BigDecimal;
import java.util.UUID;

public interface ProductSalesQuantityProjection {

  UUID getProductId();

  BigDecimal getQuantity();
}
