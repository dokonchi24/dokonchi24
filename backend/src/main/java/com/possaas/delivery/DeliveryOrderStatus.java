package com.possaas.delivery;

/**
 * Жизненный цикл заказа на доставку: NEW → ACCEPTED → DELIVERING → DELIVERED,
 * отмена возможна из любого статуса, кроме уже доставленного.
 */
public enum DeliveryOrderStatus {
  NEW,
  ACCEPTED,
  DELIVERING,
  DELIVERED,
  CANCELLED;

  public boolean canTransitionTo(DeliveryOrderStatus target) {
    if (this == target) {
      return false;
    }
    if (target == CANCELLED) {
      return this != DELIVERED;
    }
    return switch (this) {
      case NEW -> target == ACCEPTED;
      case ACCEPTED -> target == DELIVERING;
      case DELIVERING -> target == DELIVERED;
      case DELIVERED, CANCELLED -> false;
    };
  }

  /** Активные заказы — те, что ещё требуют действий магазина. */
  public boolean isActive() {
    return this == NEW || this == ACCEPTED || this == DELIVERING;
  }
}
