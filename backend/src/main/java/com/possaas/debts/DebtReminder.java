package com.possaas.debts;

import com.possaas.accounts.Account;
import com.possaas.stores.Store;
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

@Entity
@Table(name = "debt_reminders")
public class DebtReminder {
  @Id @GeneratedValue private UUID id;
  @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "account_id") private Account account;
  @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "store_id") private Store store;
  @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "debt_id") private Debt debt;
  @Column(name = "reminder_type", nullable = false, length = 32) private String reminderType;
  @Column(nullable = false, length = 16) private String channel;
  @Column(nullable = false, length = 16) private String status;
  @Column(name = "error_message", length = 500) private String errorMessage;
  @CreationTimestamp @Column(name = "created_at", nullable = false, updatable = false) private Instant createdAt;
  @Column(name = "sent_at") private Instant sentAt;

  public void setAccount(Account account) { this.account = account; }
  public void setStore(Store store) { this.store = store; }
  public void setDebt(Debt debt) { this.debt = debt; }
  public void setReminderType(String reminderType) { this.reminderType = reminderType; }
  public void setChannel(String channel) { this.channel = channel; }
  public void setStatus(String status) { this.status = status; }
  public void setErrorMessage(String errorMessage) { this.errorMessage = errorMessage; }
  public void setSentAt(Instant sentAt) { this.sentAt = sentAt; }
}
