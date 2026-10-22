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
@Table(name = "platform_http_errors")
public class PlatformHttpError {
  @Id @GeneratedValue private UUID id;
  @Column(name = "user_id") private UUID userId;
  @Column(nullable = false, length = 16) private String method;
  @Column(nullable = false, length = 1000) private String path;
  @Column(nullable = false) private int status;
  @Column(length = 2000) private String message;
  @CreationTimestamp @Column(name = "created_at", nullable = false, updatable = false) private Instant createdAt;

  public UUID getId() { return id; }
  public UUID getUserId() { return userId; }
  public void setUserId(UUID value) { userId = value; }
  public String getMethod() { return method; }
  public void setMethod(String value) { method = value; }
  public String getPath() { return path; }
  public void setPath(String value) { path = value; }
  public int getStatus() { return status; }
  public void setStatus(int value) { status = value; }
  public String getMessage() { return message; }
  public void setMessage(String value) { message = value; }
  public Instant getCreatedAt() { return createdAt; }
}
