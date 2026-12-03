package com.possaas.delivery;

import com.possaas.products.Product;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.util.UUID;

/** Позиция заказа на доставку. Название и цена — снимок на момент заказа. */
@Entity
@Table(name = "delivery_order_items")
public class DeliveryOrderItem {

  @Id
  @GeneratedValue
  private UUID id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "order_id", nullable = false)
  private DeliveryOrder order;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "product_id")
  private Product product;

  @Column(name = "name_snapshot", nullable = false, length = 255)
  private String nameSnapshot;

  @Column(name = "barcode_snapshot", length = 64)
  private String barcodeSnapshot;

  @Column(nullable = false, precision = 14, scale = 3)
  private BigDecimal quantity;

  @Column(nullable = false, precision = 14, scale = 2)
  private BigDecimal price;

  protected DeliveryOrderItem() {
  }

  public DeliveryOrderItem(Product product, BigDecimal quantity, BigDecimal price) {
    this.product = product;
    this.nameSnapshot = product.getName();
    this.barcodeSnapshot = product.getBarcode();
    this.quantity = quantity;
    this.price = price;
  }

  void attachTo(DeliveryOrder order) {
    this.order = order;
  }

  public BigDecimal lineTotal() {
    return price.multiply(quantity);
  }

  public UUID getId() {
    return id;
  }

  public Product getProduct() {
    return product;
  }

  public String getNameSnapshot() {
    return nameSnapshot;
  }

  public String getBarcodeSnapshot() {
    return barcodeSnapshot;
  }

  public BigDecimal getQuantity() {
    return quantity;
  }

  public BigDecimal getPrice() {
    return price;
  }
}
