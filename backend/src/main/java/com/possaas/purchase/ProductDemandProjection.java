package com.possaas.purchase;

import java.math.BigDecimal;
import java.util.UUID;

public interface ProductDemandProjection {
  UUID getProductId();

  BigDecimal getQuantity7();

  BigDecimal getQuantity14();

  BigDecimal getQuantity30();

  BigDecimal getQuantity90();

  BigDecimal getQuantity180();

  BigDecimal getQuantity365();
}
