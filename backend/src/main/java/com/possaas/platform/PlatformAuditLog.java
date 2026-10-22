package com.possaas.platform;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;

@Entity
@Table(name = "platform_audit_logs")
public class PlatformAuditLog {
  @Id @GeneratedValue private UUID id;
  @Column(name = "actor_user_id") private UUID actorUserId;
  @Column(name = "actor_email", length = 255) private String actorEmail;
  @Column(name = "account_id") private UUID accountId;
  @Column(name = "store_id") private UUID storeId;
  @Column(nullable = false, length = 64) private String action;
  @Column(nullable = false, length = 1000) private String description;
  @CreationTimestamp @Column(name = "created_at", nullable = false, updatable = false) private Instant createdAt;

  public UUID getId() { return id; }
  public UUID getActorUserId() { return actorUserId; }
  public void setActorUserId(UUID value) { actorUserId = value; }
  public String getActorEmail() { return actorEmail; }
  public void setActorEmail(String value) { actorEmail = value; }
  public UUID getAccountId() { return accountId; }
  public void setAccountId(UUID value) { accountId = value; }
  public UUID getStoreId() { return storeId; }
  public void setStoreId(UUID value) { storeId = value; }
  public String getAction() { return action; }
  public void setAction(String value) { action = value; }
  public String getDescription() { return description; }
  public void setDescription(String value) { description = value; }
  public Instant getCreatedAt() { return createdAt; }
}
