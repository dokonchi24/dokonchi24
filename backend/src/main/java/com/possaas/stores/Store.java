package com.possaas.stores;

import com.possaas.accounts.Account;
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
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

@Entity
@Table(name = "stores")
public class Store {

  @Id
  @GeneratedValue
  private UUID id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "account_id", nullable = false)
  private Account account;

  @Column(nullable = false, length = 180)
  private String name;

  @Column(length = 255)
  private String address;

  @Column(nullable = false, length = 64)
  private String timezone = "Asia/Tashkent";

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 32)
  private StoreEngine engine = StoreEngine.GROCERY;

  @Column(nullable = false, length = 32)
  private String status = "ACTIVE";

  // ---- публичная витрина в мобильном приложении ----

  @Column(length = 32)
  private String phone;

  @Column(precision = 9, scale = 6)
  private java.math.BigDecimal latitude;

  @Column(precision = 9, scale = 6)
  private java.math.BigDecimal longitude;

  @Column(name = "opens_at")
  private java.time.LocalTime opensAt;

  @Column(name = "closes_at")
  private java.time.LocalTime closesAt;

  /** «Ушёл на обед»: закрывает магазин вручную, не трогая часы работы. */
  @Column(name = "temporarily_closed", nullable = false)
  private boolean temporarilyClosed = false;

  /** Показывать магазин покупателям. Включает только владелец, по умолчанию выключено. */
  @Column(name = "public_visible", nullable = false)
  private boolean publicVisible = false;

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

  public String getName() {
    return name;
  }

  public void setName(String name) {
    this.name = name;
  }

  public String getAddress() {
    return address;
  }

  public void setAddress(String address) {
    this.address = address;
  }

  public String getTimezone() {
    return timezone;
  }

  public void setTimezone(String timezone) {
    this.timezone = timezone;
  }

  public StoreEngine getEngine() {
    return engine;
  }

  public void setEngine(StoreEngine engine) {
    this.engine = engine;
  }

  public String getStatus() {
    return status;
  }

  public void setStatus(String status) {
    this.status = status;
  }

  public String getPhone() {
    return phone;
  }

  public void setPhone(String phone) {
    this.phone = phone;
  }

  public java.math.BigDecimal getLatitude() {
    return latitude;
  }

  public void setLatitude(java.math.BigDecimal latitude) {
    this.latitude = latitude;
  }

  public java.math.BigDecimal getLongitude() {
    return longitude;
  }

  public void setLongitude(java.math.BigDecimal longitude) {
    this.longitude = longitude;
  }

  public java.time.LocalTime getOpensAt() {
    return opensAt;
  }

  public void setOpensAt(java.time.LocalTime opensAt) {
    this.opensAt = opensAt;
  }

  public java.time.LocalTime getClosesAt() {
    return closesAt;
  }

  public void setClosesAt(java.time.LocalTime closesAt) {
    this.closesAt = closesAt;
  }

  public boolean isTemporarilyClosed() {
    return temporarilyClosed;
  }

  public void setTemporarilyClosed(boolean temporarilyClosed) {
    this.temporarilyClosed = temporarilyClosed;
  }

  public boolean isPublicVisible() {
    return publicVisible;
  }

  public void setPublicVisible(boolean publicVisible) {
    this.publicVisible = publicVisible;
  }

  /** Открыт ли магазин сейчас. null — часы работы не заданы. */
  public Boolean openNow() {
    if (temporarilyClosed) {
      return false;
    }
    if (opensAt == null || closesAt == null) {
      return null;
    }
    java.time.LocalTime now = java.time.LocalTime.now(java.time.ZoneId.of(timezone));
    if (closesAt.isAfter(opensAt)) {
      return !now.isBefore(opensAt) && now.isBefore(closesAt);
    }
    // магазин работает за полночь
    return !now.isBefore(opensAt) || now.isBefore(closesAt);
  }

  public Instant getCreatedAt() {
    return createdAt;
  }

  public Instant getUpdatedAt() {
    return updatedAt;
  }
}
