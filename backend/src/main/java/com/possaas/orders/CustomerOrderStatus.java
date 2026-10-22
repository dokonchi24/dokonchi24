package com.possaas.orders;

/**
 * Жизненный цикл заказа под клиента: NEW → ORDERED → ARRIVED → ISSUED,
 * и отмена из любого статуса, кроме уже выданного.
 */
public enum CustomerOrderStatus {
  NEW,
  ORDERED,
  ARRIVED,
  ISSUED,
  CANCELLED;

  public boolean canTransitionTo(CustomerOrderStatus target) {
    if (this == target) {
      return false;
    }
    if (target == CANCELLED) {
      return this != ISSUED;
    }
    return switch (this) {
      case NEW -> target == ORDERED;
      case ORDERED -> target == ARRIVED;
      case ARRIVED -> target == ISSUED;
      case ISSUED, CANCELLED -> false;
    };
  }
}
