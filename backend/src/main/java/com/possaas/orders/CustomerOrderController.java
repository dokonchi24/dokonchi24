package com.possaas.orders;

import com.possaas.auth.AuthPrincipal;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/accounts/{accountId}/stores/{storeId}/customer-orders")
public class CustomerOrderController {

  private final CustomerOrderService customerOrderService;

  public CustomerOrderController(CustomerOrderService customerOrderService) {
    this.customerOrderService = customerOrderService;
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public CustomerOrderResponse create(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @AuthenticationPrincipal AuthPrincipal principal,
      @Valid @RequestBody CreateCustomerOrderRequest request) {
    return customerOrderService.create(accountId, storeId, principal.userId(), request);
  }

  @GetMapping("/page")
  public CustomerOrderPageResponse page(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @RequestParam(required = false) String status,
      @RequestParam(required = false) UUID customerId,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "50") int size) {
    return customerOrderService.getPage(accountId, storeId, status, customerId, page, size);
  }

  @GetMapping("/{orderId}")
  public CustomerOrderResponse get(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @PathVariable UUID orderId) {
    return customerOrderService.get(accountId, storeId, orderId);
  }

  @PatchMapping("/{orderId}/status")
  public CustomerOrderResponse updateStatus(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @PathVariable UUID orderId,
      @Valid @RequestBody UpdateCustomerOrderStatusRequest request) {
    return customerOrderService.updateStatus(accountId, storeId, orderId, request);
  }

  @PostMapping("/{orderId}/issue")
  public CustomerOrderResponse issue(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @PathVariable UUID orderId,
      @AuthenticationPrincipal AuthPrincipal principal,
      @Valid @RequestBody(required = false) IssueCustomerOrderRequest request) {
    return customerOrderService.issue(accountId, storeId, orderId, principal.userId(), request);
  }
}
