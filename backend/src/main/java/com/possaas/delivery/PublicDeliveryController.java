package com.possaas.delivery;

import com.possaas.buyers.BuyerAuthService;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Заказ с витрины. Токен покупателя необязателен: заказать можно и без входа,
 * но если он есть — заказ попадает в историю покупателя.
 */
@RestController
@RequestMapping("/api/public/stores/{storeId}/delivery-orders")
public class PublicDeliveryController {

  private final DeliveryOrderService deliveryOrderService;
  private final BuyerAuthService buyerAuthService;

  public PublicDeliveryController(
      DeliveryOrderService deliveryOrderService, BuyerAuthService buyerAuthService) {
    this.deliveryOrderService = deliveryOrderService;
    this.buyerAuthService = buyerAuthService;
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public PublicDeliveryOrderResponse create(
      @PathVariable UUID storeId,
      @Valid @RequestBody CreateDeliveryOrderRequest request,
      @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
    return deliveryOrderService.createFromStorefront(
        storeId, request, buyerAuthService.findBuyer(authorization).orElse(null));
  }

  /** Стоимость доставки до оформления: покупатель видит итог заранее. */
  @GetMapping("/quote")
  public DeliveryQuoteResponse quote(
      @PathVariable UUID storeId,
      @RequestParam(defaultValue = "DELIVERY") Fulfillment fulfillment,
      @RequestParam(defaultValue = "0") BigDecimal itemsAmount,
      @RequestParam(required = false) BigDecimal lat,
      @RequestParam(required = false) BigDecimal lon) {
    return deliveryOrderService.quote(storeId, fulfillment, itemsAmount, lat, lon);
  }

  @GetMapping("/{orderId}")
  public PublicDeliveryOrderResponse track(
      @PathVariable UUID storeId, @PathVariable UUID orderId, @RequestParam String phone) {
    return deliveryOrderService.trackForBuyer(storeId, orderId, phone);
  }
}
