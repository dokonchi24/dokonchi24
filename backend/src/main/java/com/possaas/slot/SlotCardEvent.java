package com.possaas.slot;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;

/**
 * Показ карточки слота и нажатие по ней. Замер — обязательная часть слота,
 * а не опция: это единственный элемент приложения, по которому можно честно
 * понять, что возвращает людей.
 */
@Entity
@Table(name = "slot_card_events")
public class SlotCardEvent {

  @Id
  @GeneratedValue
  private UUID id;

  @Column(name = "buyer_id", nullable = false)
  private UUID buyerId;

  @Column(name = "store_id", nullable = false)
  private UUID storeId;

  @Enumerated(EnumType.STRING)
  @Column(name = "card_type", nullable = false, length = 32)
  private SlotCardType cardType;

  /** Повод, а не карточка: пока он тот же, новая строка не появляется. */
  @Column(name = "card_key", nullable = false, length = 64)
  private String cardKey;

  @CreationTimestamp
  @Column(name = "shown_at", nullable = false, updatable = false)
  private Instant shownAt;

  @Column(name = "clicked_at")
  private Instant clickedAt;

  protected SlotCardEvent() {
  }

  public SlotCardEvent(UUID buyerId, UUID storeId, SlotCardType cardType, String cardKey) {
    this.buyerId = buyerId;
    this.storeId = storeId;
    this.cardType = cardType;
    this.cardKey = cardKey;
  }

  public UUID getId() {
    return id;
  }

  public UUID getBuyerId() {
    return buyerId;
  }

  public UUID getStoreId() {
    return storeId;
  }

  public SlotCardType getCardType() {
    return cardType;
  }

  public String getCardKey() {
    return cardKey;
  }

  public Instant getShownAt() {
    return shownAt;
  }

  public Instant getClickedAt() {
    return clickedAt;
  }

  public void setClickedAt(Instant clickedAt) {
    this.clickedAt = clickedAt;
  }
}
