package com.possaas.requests;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * Заявка покупателя на товар, которого нет на полке.
 * Для автозапчастей это половина оборота: деталь заказывают под клиента.
 */
public final class ProductRequestPayload {

  private ProductRequestPayload() {
  }

  public record Create(
      @NotBlank @Size(max = 200) String buyerName,
      @NotBlank @Size(max = 40) String buyerPhone,
      @Size(max = 2000) String note,
      @NotEmpty @Size(max = 20) @Valid List<Item> items
  ) {
  }

  public record Item(
      @NotBlank @Size(max = 255) String name,
      @Size(max = 64) String brand,
      @Size(max = 64) String partNumber,
      @jakarta.validation.constraints.Positive java.math.BigDecimal quantity
  ) {
  }

  public record Created(java.util.UUID requestId, String storeName) {
  }
}
