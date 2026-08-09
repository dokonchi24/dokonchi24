package com.possaas.debts;

import com.possaas.auth.AuthPrincipal;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/accounts/{accountId}/stores/{storeId}/debts")
public class DebtController {

  private final DebtService debtService;

  public DebtController(DebtService debtService) {
    this.debtService = debtService;
  }

  @GetMapping
  public List<DebtResponse> list(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @RequestParam(defaultValue = "ALL") String status) {
    return debtService.list(accountId, storeId, status);
  }

  @GetMapping("/summary")
  public DebtSummaryResponse summary(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId) {
    return debtService.summary(accountId, storeId);
  }

  @PostMapping("/{debtId}/payments")
  public DebtResponse addPayment(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @PathVariable UUID debtId,
      @AuthenticationPrincipal AuthPrincipal principal,
      @Valid @RequestBody CreateDebtPaymentRequest request) {
    return debtService.addPayment(accountId, storeId, debtId, principal.userId(), request);
  }
}
