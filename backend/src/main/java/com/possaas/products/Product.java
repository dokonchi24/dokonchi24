package com.possaas.products;

import com.possaas.accounts.Account;
import com.possaas.stores.Store;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

@Entity
@Table(name = "products")
public class Product {

  @Id
  @GeneratedValue
  private UUID id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "account_id", nullable = false)
  private Account account;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "store_id", nullable = false)
  private Store store;

  @Column(length = 128)
  private String barcode;

  @Column(nullable = false, length = 255)
  private String name;

  @Enumerated(EnumType.STRING)
  @Column(name = "product_type", nullable = false, length = 32)
  private ProductType productType = ProductType.PIECE;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 16)
  private ProductUnit unit = ProductUnit.PCS;

  @Column(name = "purchase_price", nullable = false, precision = 14, scale = 2)
  private BigDecimal purchasePrice = BigDecimal.ZERO;

  @Column(name = "sale_price", nullable = false, precision = 14, scale = 2)
  private BigDecimal salePrice = BigDecimal.ZERO;

  /** Опт-цена для СТО (движок AUTO_PARTS). null = опт-цены нет, продаём по sale_price. */
  @Column(name = "wholesale_price", precision = 14, scale = 2)
  private BigDecimal wholesalePrice;

  @Column(name = "is_active", nullable = false)
  private boolean active = true;

  @Column(name = "quick_access", nullable = false)
  private boolean quickAccess = false;

  // ---- поля движка AUTO_PARTS (nullable, GROCERY их не использует) ----

  @Column(length = 64)
  private String brand;

  @Column(name = "part_number", length = 64)
  private String partNumber;

  /** Нормализованный артикул под поиск: 96FD-2001 AB → 96fd2001ab. Поддерживается сеттером partNumber. */
  @Column(name = "part_number_norm", length = 64)
  private String partNumberNorm;

  @Column(length = 255)
  private String fitment;

  @Column(length = 32)
  private String shelf;

  // ---- адрес хранения: стеллаж → полка → ячейка ----
  // rackId держим обычной колонкой, а не связью: выдача поиска собирает стеллажи
  // одним запросом, и ленивый прокси на каждой строке тут только мешал бы.
  @Column(name = "rack_id")
  private UUID rackId;

  @Column(name = "level")
  private Short level;

  @Column(name = "cell")
  private Short cell;

  @CreationTimestamp
  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @UpdateTimestamp
  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt;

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

  public String getBarcode() {
    return barcode;
  }

  public void setBarcode(String barcode) {
    this.barcode = barcode;
  }

  public String getName() {
    return name;
  }

  public void setName(String name) {
    this.name = name;
  }

  public ProductType getProductType() {
    return productType;
  }

  public void setProductType(ProductType productType) {
    this.productType = productType;
  }

  public ProductUnit getUnit() {
    return unit;
  }

  public void setUnit(ProductUnit unit) {
    this.unit = unit;
  }

  public BigDecimal getPurchasePrice() {
    return purchasePrice;
  }

  public void setPurchasePrice(BigDecimal purchasePrice) {
    this.purchasePrice = purchasePrice;
  }

  public BigDecimal getSalePrice() {
    return salePrice;
  }

  public void setSalePrice(BigDecimal salePrice) {
    this.salePrice = salePrice;
  }

  public BigDecimal getWholesalePrice() {
    return wholesalePrice;
  }

  public void setWholesalePrice(BigDecimal wholesalePrice) {
    this.wholesalePrice = wholesalePrice;
  }

  public boolean isActive() {
    return active;
  }

  public String getBrand() {
    return brand;
  }

  public void setBrand(String brand) {
    this.brand = brand;
  }

  public String getPartNumber() {
    return partNumber;
  }

  public void setPartNumber(String partNumber) {
    this.partNumber = partNumber;
    String norm = PartNumber.normalize(partNumber);
    this.partNumberNorm = norm.isEmpty() ? null : norm;
  }

  public String getPartNumberNorm() {
    return partNumberNorm;
  }

  public String getFitment() {
    return fitment;
  }

  public void setFitment(String fitment) {
    this.fitment = fitment;
  }

  public String getShelf() {
    return shelf;
  }

  public UUID getRackId() {
    return rackId;
  }

  public Short getLevel() {
    return level;
  }

  public Short getCell() {
    return cell;
  }

  /** Адрес назначается и очищается целиком: полка без стеллажа смысла не имеет. */
  public void setLocation(UUID rackId, Short level, Short cell) {
    this.rackId = rackId;
    this.level = level;
    this.cell = cell;
  }

  public void setShelf(String shelf) {
    this.shelf = shelf;
  }

  public void setActive(boolean active) {
    this.active = active;
  }

  public boolean isQuickAccess() {
    return quickAccess;
  }

  public void setQuickAccess(boolean quickAccess) {
    this.quickAccess = quickAccess;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }

  public Instant getUpdatedAt() {
    return updatedAt;
  }
}
