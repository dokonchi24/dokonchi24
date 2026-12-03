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

  // ---- как магазин отдаёт заказ покупателю ----

  @Column(name = "delivery_enabled", nullable = false)
  private boolean deliveryEnabled = true;

  @Column(name = "pickup_enabled", nullable = false)
  private boolean pickupEnabled = true;

  /** Фиксированная стоимость доставки по магазину. */
  @Column(name = "delivery_fee", nullable = false, precision = 14, scale = 2)
  private java.math.BigDecimal deliveryFee = java.math.BigDecimal.ZERO;

  /** От какой суммы товаров доставка бесплатна. null — такого порога нет. */
  @Column(name = "free_delivery_from", precision = 14, scale = 2)
  private java.math.BigDecimal freeDeliveryFrom;

  /** Радиус зоны доставки в километрах. null — зона не ограничена. */
  @Column(name = "delivery_radius_km", precision = 6, scale = 2)
  private java.math.BigDecimal deliveryRadiusKm;

  /** Через сколько минут примерно привозят. null — магазин срок не обещает. */
  @Column(name = "delivery_minutes")
  private Integer deliveryMinutes;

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

  public boolean isDeliveryEnabled() {
    return deliveryEnabled;
  }

  public void setDeliveryEnabled(boolean deliveryEnabled) {
    this.deliveryEnabled = deliveryEnabled;
  }

  public boolean isPickupEnabled() {
    return pickupEnabled;
  }

  public void setPickupEnabled(boolean pickupEnabled) {
    this.pickupEnabled = pickupEnabled;
  }

  public java.math.BigDecimal getDeliveryFee() {
    return deliveryFee;
  }

  public void setDeliveryFee(java.math.BigDecimal deliveryFee) {
    this.deliveryFee = deliveryFee == null ? java.math.BigDecimal.ZERO : deliveryFee;
  }

  public java.math.BigDecimal getFreeDeliveryFrom() {
    return freeDeliveryFrom;
  }

  public void setFreeDeliveryFrom(java.math.BigDecimal freeDeliveryFrom) {
    this.freeDeliveryFrom = freeDeliveryFrom;
  }

  public java.math.BigDecimal getDeliveryRadiusKm() {
    return deliveryRadiusKm;
  }

  public void setDeliveryRadiusKm(java.math.BigDecimal deliveryRadiusKm) {
    this.deliveryRadiusKm = deliveryRadiusKm;
  }

  public Integer getDeliveryMinutes() {
    return deliveryMinutes;
  }

  public void setDeliveryMinutes(Integer deliveryMinutes) {
    this.deliveryMinutes = deliveryMinutes;
  }

  /**
   * Стоимость доставки для заказа на такую сумму товаров.
   * Порог бесплатной доставки обнуляет тариф.
   */
  public java.math.BigDecimal deliveryFeeFor(java.math.BigDecimal itemsAmount) {
    if (freeDeliveryFrom != null && itemsAmount != null
        && itemsAmount.compareTo(freeDeliveryFrom) >= 0) {
      return java.math.BigDecimal.ZERO;
    }
    return deliveryFee;
  }

  /** Есть ли у магазина точка на карте — без неё расстояние не посчитать. */
  public boolean hasCoordinates() {
    return latitude != null && longitude != null;
  }

  /**
   * Сколько минут до закрытия. null — часы не заданы, магазин закрыт
   * или до закрытия ещё далеко: предупреждать имеет смысл в последний час.
   */
  public Integer minutesToClose() {
    if (!Boolean.TRUE.equals(openNow()) || closesAt == null) {
      return null;
    }
    java.time.LocalTime now = java.time.LocalTime.now(java.time.ZoneId.of(timezone));
    long minutes = java.time.Duration.between(now, closesAt).toMinutes();
    if (minutes < 0) {
      // магазин работает за полночь — закрытие уже завтра
      minutes += java.time.Duration.ofDays(1).toMinutes();
    }
    return minutes <= 60 ? (int) minutes : null;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }

  public Instant getUpdatedAt() {
    return updatedAt;
  }
}
