package com.possaas.products;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;

/**
 * Кросс-номер (аналог) детали для движка AUTO_PARTS.
 * Одна деталь имеет несколько взаимозаменяемых артикулов разных производителей;
 * поиск идёт по нормализованному номеру (lower, без пробелов/дефисов).
 */
@Entity
@Table(name = "part_numbers")
public class PartNumber {

  @Id
  @GeneratedValue
  private UUID id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "product_id", nullable = false)
  private Product product;

  @Column(name = "number_raw", nullable = false, length = 64)
  private String numberRaw;

  @Column(name = "number_norm", nullable = false, length = 64)
  private String numberNorm;

  @CreationTimestamp
  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  /** Нормализация артикула: 96FD-2001 AB → 96fd2001ab */
  public static String normalize(String raw) {
    return raw == null ? "" : raw.replaceAll("[^0-9A-Za-z]", "").toLowerCase();
  }

  public UUID getId() {
    return id;
  }

  public Product getProduct() {
    return product;
  }

  public void setProduct(Product product) {
    this.product = product;
  }

  public String getNumberRaw() {
    return numberRaw;
  }

  public void setNumberRaw(String numberRaw) {
    this.numberRaw = numberRaw;
    this.numberNorm = normalize(numberRaw);
  }

  public String getNumberNorm() {
    return numberNorm;
  }
}
