package com.possaas.platform;

import com.possaas.accounts.Account;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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

@Entity
@Table(name = "platform_billing_records")
public class PlatformBillingRecord {
  @Id @GeneratedValue private UUID id;
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "account_id", nullable = false) private Account account;
  @Column(nullable = false, precision = 14, scale = 2) private BigDecimal amount;
  @Column(nullable = false, length = 8) private String currency = "UZS";
  @Column(nullable = false, length = 32) private String status;
  @Column(length = 500) private String note;
  @Column(name = "paid_at") private Instant paidAt;
  @Column(name = "created_by_user_id") private UUID createdByUserId;
  @CreationTimestamp @Column(name = "created_at", nullable = false, updatable = false) private Instant createdAt;

  public UUID getId() { return id; }
  public Account getAccount() { return account; }
  public void setAccount(Account value) { account = value; }
  public BigDecimal getAmount() { return amount; }
  public void setAmount(BigDecimal value) { amount = value; }
  public String getCurrency() { return currency; }
  public void setCurrency(String value) { currency = value; }
  public String getStatus() { return status; }
  public void setStatus(String value) { status = value; }
  public String getNote() { return note; }
  public void setNote(String value) { note = value; }
  public Instant getPaidAt() { return paidAt; }
  public void setPaidAt(Instant value) { paidAt = value; }
  public UUID getCreatedByUserId() { return createdByUserId; }
  public void setCreatedByUserId(UUID value) { createdByUserId = value; }
  public Instant getCreatedAt() { return createdAt; }
}
