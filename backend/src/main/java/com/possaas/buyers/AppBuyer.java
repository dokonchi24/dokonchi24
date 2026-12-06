package com.possaas.buyers;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

/**
 * Покупатель мобильного приложения. Сознательно не привязан к account:
 * один человек покупает в магазинах разных владельцев, поэтому телефон уникален глобально.
 */
@Entity
@Table(name = "app_buyers")
public class AppBuyer {

  @Id
  @GeneratedValue
  private UUID id;

  @Column(name = "first_name", nullable = false, length = 120)
  private String firstName;

  @Column(name = "last_name", length = 120)
  private String lastName;

  @Column(nullable = false, length = 32, unique = true)
  private String phone;

  /**
   * Код покупателя для сканера на прилавке. Нуллабельный: он выдаётся при первом
   * обращении к профилю, у записей, созданных до появления кода, его ещё нет.
   */
  @Column(length = 16, unique = true)
  private String code;

  @CreationTimestamp
  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @UpdateTimestamp
  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt;

  protected AppBuyer() {
  }

  public AppBuyer(String firstName, String lastName, String phone) {
    this.firstName = firstName;
    this.lastName = lastName;
    this.phone = phone;
  }

  /** Имя и фамилия одной строкой — именно это видит магазин в заказе. */
  public String fullName() {
    return lastName == null || lastName.isBlank() ? firstName : firstName + " " + lastName;
  }

  public UUID getId() {
    return id;
  }

  public String getFirstName() {
    return firstName;
  }

  public void setFirstName(String firstName) {
    this.firstName = firstName;
  }

  public String getLastName() {
    return lastName;
  }

  public void setLastName(String lastName) {
    this.lastName = lastName;
  }

  public String getPhone() {
    return phone;
  }

  public String getCode() {
    return code;
  }

  public void setCode(String code) {
    this.code = code;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }

  public Instant getUpdatedAt() {
    return updatedAt;
  }
}
