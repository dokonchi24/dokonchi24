package com.possaas.sales;

import com.possaas.accounts.Account;
import com.possaas.customers.Customer;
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

@Entity
@Table(name = "sales")
public class Sale {

  @Id
  @GeneratedValue
  private UUID id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "account_id", nullable = false)
  private Account account;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "store_id", nullable = false)
  private Store store;

  @Column(name = "cashier_user_id")
  private UUID cashierUserId;

  /**
   * Покупатель чека. Нуллабельный: продажа у прилавка идёт без покупателя,
   * он появляется, когда кассир отсканировал его код или оформил долг.
   */
  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "customer_id")
  private Customer customer;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 32)
  private SaleStatus status = SaleStatus.COMPLETED;

  @Column(nullable = false, precision = 14, scale = 2)
  private BigDecimal subtotal = BigDecimal.ZERO;

  @Column(name = "discount_total", nullable = false, precision = 14, scale = 2)
  private BigDecimal discountTotal = BigDecimal.ZERO;

  @Column(nullable = false, precision = 14, scale = 2)
  private BigDecimal total = BigDecimal.ZERO;

  @Column(name = "cost_total", nullable = false, precision = 14, scale = 2)
  private BigDecimal costTotal = BigDecimal.ZERO;

  @Column(nullable = false, precision = 14, scale = 2)
  private BigDecimal profit = BigDecimal.ZERO;

  @Enumerated(EnumType.STRING)
  @Column(name = "payment_method", length = 32)
  private PaymentMethod paymentMethod;

  @Column(name = "paid_amount", nullable = false, precision = 14, scale = 2)
  private BigDecimal paidAmount = BigDecimal.ZERO;

  /** Чек, который отменяет этот возвратный документ (null у обычной продажи). */
  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "original_sale_id")
  private Sale originalSale;

  /** Причина возврата — заполняется на возвратном чеке. */
  @Enumerated(EnumType.STRING)
  @Column(name = "return_reason", length = 32)
  private ReturnReason returnReason;

  @CreationTimestamp
  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @OneToMany(mappedBy = "sale", cascade = CascadeType.ALL, orphanRemoval = true)
  private List<SaleItem> items = new ArrayList<>();

  public UUID getId() {
    return id;
  }

  public Account getAccount() {
    return account;
  }

  public void setAccount(Account account) {
    this.account = account;
  }

  public Store getStore() {
    return store;
  }

  public void setStore(Store store) {
    this.store = store;
  }

  public UUID getCashierUserId() {
    return cashierUserId;
  }

  public void setCashierUserId(UUID cashierUserId) {
    this.cashierUserId = cashierUserId;
  }

  public Customer getCustomer() {
    return customer;
  }

  public void setCustomer(Customer customer) {
    this.customer = customer;
  }

  public SaleStatus getStatus() {
    return status;
  }

  public void setStatus(SaleStatus status) {
    this.status = status;
  }

  public BigDecimal getSubtotal() {
    return subtotal;
  }

  public void setSubtotal(BigDecimal subtotal) {
    this.subtotal = subtotal;
  }

  public BigDecimal getDiscountTotal() {
    return discountTotal;
  }

  public void setDiscountTotal(BigDecimal discountTotal) {
    this.discountTotal = discountTotal;
  }

  public BigDecimal getTotal() {
    return total;
  }

  public void setTotal(BigDecimal total) {
    this.total = total;
  }

  public BigDecimal getCostTotal() {
    return costTotal;
  }

  public void setCostTotal(BigDecimal costTotal) {
    this.costTotal = costTotal;
  }

  public BigDecimal getProfit() {
    return profit;
  }

  public void setProfit(BigDecimal profit) {
    this.profit = profit;
  }

  public PaymentMethod getPaymentMethod() {
    return paymentMethod;
  }

  public void setPaymentMethod(PaymentMethod paymentMethod) {
    this.paymentMethod = paymentMethod;
  }

  public BigDecimal getPaidAmount() {
    return paidAmount;
  }

  public void setPaidAmount(BigDecimal paidAmount) {
    this.paidAmount = paidAmount;
  }

  public Sale getOriginalSale() {
    return originalSale;
  }

  public void setOriginalSale(Sale originalSale) {
    this.originalSale = originalSale;
  }

  public ReturnReason getReturnReason() {
    return returnReason;
  }

  public void setReturnReason(ReturnReason returnReason) {
    this.returnReason = returnReason;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }

  public List<SaleItem> getItems() {
    return items;
  }

  public void addItem(SaleItem item) {
    item.setSale(this);
    items.add(item);
  }
}
