package com.possaas.sales;

import com.possaas.auth.AuthPrincipal;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/accounts/{accountId}/stores/{storeId}/sales")
public class SalesController {

  private final SalesService salesService;

  public SalesController(SalesService salesService) {
    this.salesService = salesService;
  }

  @GetMapping
  public List<SaleResponse> list(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to) {
    return salesService.listSales(accountId, storeId, from, to);
  }

  @GetMapping("/page")
  public SalePageResponse page(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "50") int size) {
    return salesService.getSalesPage(accountId, storeId, from, to, page, size);
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public SaleResponse completeSale(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @AuthenticationPrincipal AuthPrincipal principal,
      @Valid @RequestBody CompleteSaleRequest request) {
    return salesService.completeSale(accountId, storeId, principal.userId(), request);
  }

  @PostMapping("/{saleId}/return")
  public SaleResponse returnSale(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @PathVariable UUID saleId,
      @Valid @RequestBody(required = false) ReturnSaleRequest request) {
    return salesService.returnSale(accountId, storeId, saleId, request);
  }
}
