package com.possaas.delivery;

import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Сторона магазина: входящие заказы на доставку. */
@RestController
@RequestMapping("/api/accounts/{accountId}/stores/{storeId}/delivery-orders")
public class DeliveryOrderController {

  private final DeliveryOrderService deliveryOrderService;

  public DeliveryOrderController(DeliveryOrderService deliveryOrderService) {
    this.deliveryOrderService = deliveryOrderService;
  }

  @GetMapping
  public DeliveryOrderPageResponse list(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @RequestParam(defaultValue = "ACTIVE") String status,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return deliveryOrderService.list(accountId, storeId, status, page, size);
  }

  @GetMapping("/{orderId}")
  public DeliveryOrderResponse get(
      @PathVariable UUID accountId, @PathVariable UUID storeId, @PathVariable UUID orderId) {
    return deliveryOrderService.get(accountId, storeId, orderId);
  }

  @PatchMapping("/{orderId}/status")
  public DeliveryOrderResponse updateStatus(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @PathVariable UUID orderId,
      @Valid @RequestBody UpdateDeliveryOrderStatusRequest request) {
    return deliveryOrderService.updateStatus(accountId, storeId, orderId, request);
  }
}
