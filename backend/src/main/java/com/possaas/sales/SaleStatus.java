package com.possaas.sales;

public enum SaleStatus {
  COMPLETED,
  PARTIALLY_RETURNED,
  /** Документ частичного возврата: суммы и количества отрицательные. */
  REFUND,
  RETURNED,
  VOIDED;

  /**
   * Участвует ли документ в выручке, прибыли и спросе. REFUND входит со знаком минус,
   * поэтому частично возвращённый чек гасится ровно на возвращённую часть.
   * RETURNED исключён с обеих сторон: чек и его возвраты гасят друг друга целиком.
   */
  public boolean countsTowardsRevenue() {
    return this == COMPLETED || this == PARTIALLY_RETURNED || this == REFUND;
  }

  /** Возврат — не отдельный чек, в количество чеков он не идёт. */
  public boolean countsAsCheck() {
    return this == COMPLETED || this == PARTIALLY_RETURNED;
  }
}
