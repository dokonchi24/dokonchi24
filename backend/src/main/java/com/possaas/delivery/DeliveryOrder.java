package com.possaas.delivery;

import com.possaas.accounts.Account;
import com.possaas.stores.Store;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

/** Заказ на доставку, оставленный покупателем с витрины. */
@Entity
@Table(name = "delivery_orders")
public class DeliveryOrder {

  @Id
  @GeneratedValue
  private UUID id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "account_id", nullable = false)
  private Account account;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "store_id", nullable = false)
  private Store store;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 32)
  private DeliveryOrderStatus status = DeliveryOrderStatus.NEW;

  @Column(name = "buyer_name", nullable = false, length = 200)
  private String buyerName;

  @Column(name = "buyer_phone", nullable = false, length = 40)
  private String buyerPhone;

  /** У самовывоза адреса нет — покупатель забирает заказ сам. */
  @Column(length = 500)
  private String address;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 16)
  private Fulfillment fulfillment = Fulfillment.DELIVERY;

  @Column(columnDefinition = "text")
  private String note;

  @Column(precision = 10, scale = 7)
  private BigDecimal latitude;

  @Column(precision = 10, scale = 7)
  private BigDecimal longitude;

  /** Сумма товаров без доставки. */
  @Column(name = "items_amount", nullable = false, precision = 14, scale = 2)
  private BigDecimal itemsAmount = BigDecimal.ZERO;

  @Column(name = "delivery_fee", nullable = false, precision = 14, scale = 2)
  private BigDecimal deliveryFee = BigDecimal.ZERO;

  /** Товары плюс доставка — то, что покупатель платит при получении. */
  @Column(name = "total_amount", nullable = false, precision = 14, scale = 2)
  private BigDecimal totalAmount = BigDecimal.ZERO;

  /** Заказ зарегистрированного покупателя; null — заказ оставлен без входа. */
  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "buyer_id")
  private com.possaas.buyers.AppBuyer buyer;

  @Column(name = "cancel_reason", length = 255)
  private String cancelReason;

  @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
  private List<DeliveryOrderItem> items = new ArrayList<>();

  @CreationTimestamp
  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @UpdateTimestamp
  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt;

  protected DeliveryOrder() {
  }

  public DeliveryOrder(
      Account account,
      Store store,
      String buyerName,
      String buyerPhone,
      Fulfillment fulfillment,
      String address) {
    this.account = account;
    this.store = store;
    this.buyerName = buyerName;
    this.buyerPhone = buyerPhone;
    this.fulfillment = fulfillment;
    this.address = address;
  }

  public void addItem(DeliveryOrderItem item) {
    item.attachTo(this);
    items.add(item);
  }

  /**
   * Сумма заказа считается по снимкам позиций, а не по текущему прайсу.
   * Доставка — отдельной строкой: покупатель видит её до подтверждения заказа.
   */
  public void recalculateTotal(BigDecimal deliveryFee) {
    this.itemsAmount = items.stream()
        .map(DeliveryOrderItem::lineTotal)
        .reduce(BigDecimal.ZERO, BigDecimal::add);
    this.deliveryFee = deliveryFee == null ? BigDecimal.ZERO : deliveryFee;
    this.totalAmount = this.itemsAmount.add(this.deliveryFee);
  }

  public UUID getId() {
    return id;
  }

  public Account getAccount() {
    return account;
  }

  public Store getStore() {
    return store;
  }

  public DeliveryOrderStatus getStatus() {
    return status;
  }

  public void setStatus(DeliveryOrderStatus status) {
    this.status = status;
  }

  public String getBuyerName() {
    return buyerName;
  }

  public String getBuyerPhone() {
    return buyerPhone;
  }

  public String getAddress() {
    return address;
  }

  public String getNote() {
    return note;
  }

  public void setNote(String note) {
    this.note = note;
  }

  public BigDecimal getLatitude() {
    return latitude;
  }

  public BigDecimal getLongitude() {
    return longitude;
  }

  public void setCoordinates(BigDecimal latitude, BigDecimal longitude) {
    this.latitude = latitude;
    this.longitude = longitude;
  }

  public Fulfillment getFulfillment() {
    return fulfillment;
  }

  public BigDecimal getItemsAmount() {
    return itemsAmount;
  }

  public BigDecimal getDeliveryFee() {
    return deliveryFee;
  }

  public BigDecimal getTotalAmount() {
    return totalAmount;
  }

  public com.possaas.buyers.AppBuyer getBuyer() {
    return buyer;
  }

  public void setBuyer(com.possaas.buyers.AppBuyer buyer) {
    this.buyer = buyer;
  }

  public String getCancelReason() {
    return cancelReason;
  }

  public void setCancelReason(String cancelReason) {
    this.cancelReason = cancelReason;
  }

  public List<DeliveryOrderItem> getItems() {
    return items;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }

  public Instant getUpdatedAt() {
    return updatedAt;
  }
}
