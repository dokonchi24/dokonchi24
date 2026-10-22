package com.possaas.sales;

import com.possaas.accounts.Account;
import com.possaas.products.Product;
import com.possaas.stores.Store;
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

@Entity
@Table(name = "sale_items")
public class SaleItem {

  @Id
  @GeneratedValue
  private UUID id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "account_id", nullable = false)
  private Account account;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "store_id", nullable = false)
  private Store store;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "sale_id", nullable = false)
  private Sale sale;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "product_id", nullable = false)
  private Product product;

  @Column(name = "barcode_snapshot", length = 128)
  private String barcodeSnapshot;

  @Column(name = "name_snapshot", nullable = false, length = 255)
  private String nameSnapshot;

  @Column(nullable = false, precision = 14, scale = 3)
  private BigDecimal quantity;

  /** Сколько из этой позиции уже вернули (частичные возвраты суммируются). */
  @Column(name = "returned_quantity", nullable = false, precision = 14, scale = 3)
  private BigDecimal returnedQuantity = BigDecimal.ZERO;

  @Column(name = "sale_price", nullable = false, precision = 14, scale = 2)
  private BigDecimal salePrice;

  @Column(name = "purchase_price", nullable = false, precision = 14, scale = 2)
  private BigDecimal purchasePrice;

  @Column(name = "line_total", nullable = false, precision = 14, scale = 2)
  private BigDecimal lineTotal;

  @Column(name = "cost_total", nullable = false, precision = 14, scale = 2)
  private BigDecimal costTotal;

  @Column(nullable = false, precision = 14, scale = 2)
  private BigDecimal profit;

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

  public Sale getSale() {
    return sale;
  }

  public void setSale(Sale sale) {
    this.sale = sale;
  }

  public Product getProduct() {
    return product;
  }

  public void setProduct(Product product) {
    this.product = product;
  }

  public String getBarcodeSnapshot() {
    return barcodeSnapshot;
  }

  public void setBarcodeSnapshot(String barcodeSnapshot) {
    this.barcodeSnapshot = barcodeSnapshot;
  }

  public String getNameSnapshot() {
    return nameSnapshot;
  }

  public void setNameSnapshot(String nameSnapshot) {
    this.nameSnapshot = nameSnapshot;
  }

  public BigDecimal getQuantity() {
    return quantity;
  }

  public void setQuantity(BigDecimal quantity) {
    this.quantity = quantity;
  }

  public BigDecimal getReturnedQuantity() {
    return returnedQuantity;
  }

  public void setReturnedQuantity(BigDecimal returnedQuantity) {
    this.returnedQuantity = returnedQuantity;
  }

  public BigDecimal getSalePrice() {
    return salePrice;
  }

  public void setSalePrice(BigDecimal salePrice) {
    this.salePrice = salePrice;
  }

  public BigDecimal getPurchasePrice() {
    return purchasePrice;
  }

  public void setPurchasePrice(BigDecimal purchasePrice) {
    this.purchasePrice = purchasePrice;
  }

  public BigDecimal getLineTotal() {
    return lineTotal;
  }

  public void setLineTotal(BigDecimal lineTotal) {
    this.lineTotal = lineTotal;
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
}
