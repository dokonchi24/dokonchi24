package com.possaas.publicapi;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/**
 * Коды ошибок витрины. Раньше сообщения были зашиты по-узбекски и приходили
 * человеку независимо от выбранного языка; теперь наружу уходит код,
 * а текст подбирает клиент. Уточнение (например название товара)
 * передаётся после вертикальной черты.
 */
public final class PublicErrors {

  public static final String PHONE_INVALID = "error.phone_invalid";
  public static final String CODE_INVALID = "error.code_invalid";
  public static final String CODE_TOO_SOON = "error.code_too_soon";
  public static final String NAME_REQUIRED = "error.name_required";
  public static final String SIGN_IN_REQUIRED = "error.sign_in_required";
  public static final String ADDRESS_REQUIRED = "error.address_required";
  public static final String DELIVERY_NOT_AVAILABLE = "error.delivery_not_available";
  public static final String PICKUP_NOT_AVAILABLE = "error.pickup_not_available";
  public static final String OUTSIDE_ZONE = "error.outside_zone";
  public static final String OUT_OF_STOCK = "error.out_of_stock";
  public static final String TOO_MANY_ITEMS = "error.too_many_items";
  public static final String TOO_MANY_ORDERS = "error.too_many_orders";
  public static final String STORE_NOT_FOUND = "error.store_not_found";
  public static final String PRODUCT_NOT_FOUND = "error.product_not_found";
  public static final String ORDER_NOT_FOUND = "error.order_not_found";
  public static final String RECEIPT_NOT_FOUND = "error.receipt_not_found";
  public static final String BUYER_CODE_UNKNOWN = "error.buyer_code_unknown";

  private PublicErrors() {
  }

  public static ResponseStatusException of(HttpStatus status, String code) {
    return new ResponseStatusException(status, code);
  }

  /** Код вместе с уточнением, которое клиент подставит в текст. */
  public static ResponseStatusException of(HttpStatus status, String code, String detail) {
    return new ResponseStatusException(status, code + "|" + detail);
  }
}
