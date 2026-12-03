package com.possaas.delivery;

/** Как покупатель получает заказ: сам забирает в магазине или ему везут. */
public enum Fulfillment {
  PICKUP,
  DELIVERY;

  public boolean needsAddress() {
    return this == DELIVERY;
  }
}
