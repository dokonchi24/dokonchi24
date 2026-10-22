package com.possaas.accounts;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

@Entity
@Table(name = "accounts")
public class Account {

  @Id
  @GeneratedValue
  private UUID id;

  @Column(nullable = false, length = 180)
  private String name;

  @Column(nullable = false, length = 32)
  private String status = "ACTIVE";

  @Column(nullable = false, length = 32)
  private String plan = "FREE";

  /**
   * Последний день оплаченной подписки включительно (в {@code Asia/Tashkent}).
   * {@code null} — бессрочно: так живут аккаунты, переведённые на PRO вручную
   * до появления сроков, и все FREE-аккаунты.
   */
  @Column(name = "paid_until")
  private LocalDate paidUntil;

  @CreationTimestamp
  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @UpdateTimestamp
  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt;

  public UUID getId() {
    return id;
  }

  public String getName() {
    return name;
  }

  public void setName(String name) {
    this.name = name;
  }

  public String getStatus() {
    return status;
  }

  public void setStatus(String status) {
    this.status = status;
  }

  public String getPlan() {
    return plan;
  }

  public void setPlan(String plan) {
    this.plan = plan;
  }

  public LocalDate getPaidUntil() {
    return paidUntil;
  }

  public void setPaidUntil(LocalDate paidUntil) {
    this.paidUntil = paidUntil;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }

  public Instant getUpdatedAt() {
    return updatedAt;
  }
}
