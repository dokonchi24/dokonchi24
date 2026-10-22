package com.possaas.customers;

import com.possaas.accounts.Account;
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
import org.hibernate.annotations.UpdateTimestamp;

@Entity
@Table(name = "customers")
public class Customer {

  @Id
  @GeneratedValue
  private UUID id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "account_id", nullable = false)
  private Account account;

  @Column(name = "full_name", nullable = false, length = 180)
  private String fullName;

  @Column(nullable = false, length = 32)
  private String phone;

  @Column(columnDefinition = "text")
  private String notes;

  @Column(name = "sms_consent", nullable = false)
  private boolean smsConsent;

  /** Клиент-СТО: покупает по опт-цене (движок AUTO_PARTS). */
  @Column(nullable = false)
  private boolean wholesale = false;

  /** Потолок непогашенного долга. null = лимит не задан, проверка не выполняется. */
  @Column(name = "credit_limit", precision = 14, scale = 2)
  private java.math.BigDecimal creditLimit;

  @Column(nullable = false)
  private boolean active = true;

  @CreationTimestamp
  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @UpdateTimestamp
  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt;

  public UUID getId() { return id; }
  public Account getAccount() { return account; }
  public void setAccount(Account account) { this.account = account; }
  public String getFullName() { return fullName; }
  public void setFullName(String fullName) { this.fullName = fullName; }
  public String getPhone() { return phone; }
  public void setPhone(String phone) { this.phone = phone; }
  public String getNotes() { return notes; }
  public void setNotes(String notes) { this.notes = notes; }
  public boolean isSmsConsent() { return smsConsent; }
  public void setSmsConsent(boolean smsConsent) { this.smsConsent = smsConsent; }
  public boolean isWholesale() { return wholesale; }
  public void setWholesale(boolean wholesale) { this.wholesale = wholesale; }
  public java.math.BigDecimal getCreditLimit() { return creditLimit; }
  public void setCreditLimit(java.math.BigDecimal creditLimit) { this.creditLimit = creditLimit; }
  public boolean isActive() { return active; }
  public void setActive(boolean active) { this.active = active; }
  public Instant getCreatedAt() { return createdAt; }
  public Instant getUpdatedAt() { return updatedAt; }
}
