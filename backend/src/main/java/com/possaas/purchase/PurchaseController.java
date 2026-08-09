package com.possaas.purchase;

import com.possaas.auth.AuthPrincipal;
import java.math.BigDecimal;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.security.core.annotation.AuthenticationPrincipal;

@RestController
@RequestMapping("/api/accounts/{accountId}/stores/{storeId}/purchase-suggestions")
public class PurchaseController {

  private final PurchaseService purchaseService;
  private final PurchaseAiService purchaseAiService;

  public PurchaseController(PurchaseService purchaseService, PurchaseAiService purchaseAiService) {
    this.purchaseService = purchaseService;
    this.purchaseAiService = purchaseAiService;
  }

  @GetMapping
  public List<PurchaseSuggestionResponse> getSuggestions(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId) {
    return purchaseService.getSuggestions(accountId, storeId, 30, 7, null);
  }

  @GetMapping("/page")
  public PurchaseSuggestionPageResponse getSuggestionsPage(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "25") int size,
      @RequestParam(defaultValue = "30") int analysisDays,
      @RequestParam(defaultValue = "7") int coverageDays,
      @RequestParam(required = false) BigDecimal budget) {
    return purchaseService.getSuggestionsPage(
        accountId, storeId, page, size, analysisDays, coverageDays, budget);
  }

  @GetMapping("/plan")
  public List<PurchaseSuggestionResponse> getPlan(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @RequestParam(defaultValue = "30") int analysisDays,
      @RequestParam(defaultValue = "7") int coverageDays,
      @RequestParam(required = false) BigDecimal budget) {
    return purchaseService.getSuggestions(accountId, storeId, analysisDays, coverageDays, budget);
  }

  @PostMapping("/ai-advice")
  public PurchaseAiAdviceResponse createAiAdvice(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @AuthenticationPrincipal AuthPrincipal principal,
      @Valid @RequestBody PurchaseAiAdviceRequest request) {
    return purchaseAiService.createAdvice(accountId, storeId, principal.userId(), request);
  }
}
