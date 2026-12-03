package com.possaas.publicapi;

import com.possaas.inventory.Inventory;
import java.math.BigDecimal;
import java.util.UUID;

/**
 * Товар на витрине. Точный остаток наружу не отдаём: покупателю разница между
 * 40 и 7 не нужна, а конкуренту она ни к чему. Вместо числа — уровень наличия,
 * плюс потолок для счётчика в корзине, чтобы нельзя было заказать больше, чем есть.
 */
public record PublicProductResponse(
    UUID productId,
    String name,
    String barcode,
    String brand,
    String partNumber,
    String fitment,
    BigDecimal salePrice,
    StockLevel stockLevel,
    BigDecimal maxOrderQuantity,
    boolean inStock
) {

  /** Остатка меньше — показываем «мало», чтобы человек не рассчитывал на объём. */
  private static final BigDecimal LOW_STOCK_THRESHOLD = BigDecimal.valueOf(5);

  /** Больше этого в один заказ с витрины всё равно не кладут. */
  private static final BigDecimal MAX_ORDER = BigDecimal.valueOf(20);

  public enum StockLevel {
    IN_STOCK,
    LOW,
    OUT
  }

  public static PublicProductResponse from(Inventory inventory) {
    var product = inventory.getProduct();
    BigDecimal quantity = inventory.getQuantity();
    boolean inStock = quantity.signum() > 0;
    StockLevel level = !inStock
        ? StockLevel.OUT
        : quantity.compareTo(LOW_STOCK_THRESHOLD) <= 0 ? StockLevel.LOW : StockLevel.IN_STOCK;
    return new PublicProductResponse(
        product.getId(),
        product.getName(),
        product.getBarcode(),
        product.getBrand(),
        product.getPartNumber(),
        product.getFitment(),
        product.getSalePrice(),
        level,
        quantity.min(MAX_ORDER),
        inStock);
  }
}
