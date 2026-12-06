package com.possaas.customers;

import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/accounts/{accountId}/stores/{storeId}/customers")
public class CustomerController {

  private final CustomerService customerService;
  private final PosBuyerLinkService posBuyerLinkService;

  public CustomerController(
      CustomerService customerService, PosBuyerLinkService posBuyerLinkService) {
    this.customerService = customerService;
    this.posBuyerLinkService = posBuyerLinkService;
  }

  @GetMapping
  public List<CustomerResponse> search(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @RequestParam(defaultValue = "") String query,
      @RequestParam(defaultValue = "50") int limit) {
    return customerService.search(accountId, storeId, query, limit);
  }

  /**
   * Покупатель по отсканированному коду: касса привязывает его к продаже.
   * Лежит под /customers сознательно — так правило доступа в
   * BearerTokenAuthenticationFilter уже разрешает чтение кассиру.
   */
  @GetMapping("/by-buyer-code")
  public PosBuyerResponse byBuyerCode(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @RequestParam String code,
      @RequestParam(required = false) String lang) {
    return posBuyerLinkService.byCode(accountId, storeId, code, lang);
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public CustomerResponse create(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @Valid @RequestBody CustomerRequest request) {
    return customerService.create(accountId, storeId, request);
  }
}
