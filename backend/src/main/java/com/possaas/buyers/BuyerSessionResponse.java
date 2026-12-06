package com.possaas.buyers;

import java.util.UUID;

/** Сессия покупателя: токен хранится в приложении, им подписываются заказы. */
public record BuyerSessionResponse(
    UUID buyerId,
    String firstName,
    String lastName,
    String phone,
    /** Код для сканера на кассе; null, пока он ещё не выдан. */
    String code,
    String token
) {

  public static BuyerSessionResponse of(AppBuyer buyer, String token) {
    return new BuyerSessionResponse(
        buyer.getId(),
        buyer.getFirstName(),
        buyer.getLastName(),
        buyer.getPhone(),
        buyer.getCode(),
        token);
  }
}
