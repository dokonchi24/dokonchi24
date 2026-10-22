package com.possaas.platform;

import com.possaas.auth.AuthPrincipal;
import com.possaas.auth.ForgotPasswordResponse;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/platform")
public class PlatformController {

  private final PlatformService platformService;
  private final PlatformAuditService auditService;
  private final PlatformSystemService systemService;

  public PlatformController(PlatformService platformService, PlatformAuditService auditService,
      PlatformSystemService systemService) {
    this.platformService = platformService;
    this.auditService = auditService;
    this.systemService = systemService;
  }

  @GetMapping("/stats")
  public PlatformStatsResponse stats() { return platformService.stats(); }

  @GetMapping("/accounts")
  public PlatformAccountPageResponse list(
      @RequestParam(defaultValue = "") String query,
      @RequestParam(defaultValue = "") String plan,
      @RequestParam(defaultValue = "") String status,
      @RequestParam(defaultValue = "false") boolean expiring,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "25") int size) {
    return platformService.listAccounts(query, plan, status, expiring, page, size);
  }

  @GetMapping("/accounts/{accountId}")
  public PlatformAccountDetailsResponse details(@PathVariable UUID accountId,
      @AuthenticationPrincipal AuthPrincipal principal) {
    return platformService.getAccountDetails(accountId, principal.userId());
  }

  @PutMapping("/accounts/{accountId}")
  public PlatformAccountResponse updateAccount(@PathVariable UUID accountId,
      @Valid @RequestBody UpdatePlatformAccountRequest request,
      @AuthenticationPrincipal AuthPrincipal principal) {
    return platformService.updateAccount(accountId, request, principal);
  }

  @PatchMapping("/accounts/{accountId}/plan")
  public PlatformAccountResponse updatePlan(@PathVariable UUID accountId,
      @Valid @RequestBody UpdatePlanRequest request,
      @AuthenticationPrincipal AuthPrincipal principal) {
    return platformService.updatePlan(accountId, request, principal);
  }

  @PatchMapping("/accounts/{accountId}/status")
  public PlatformAccountResponse updateStatus(@PathVariable UUID accountId,
      @Valid @RequestBody UpdateAccountStatusRequest request,
      @AuthenticationPrincipal AuthPrincipal principal) {
    return platformService.updateStatus(accountId, request, principal);
  }

  @PostMapping("/accounts/{accountId}/stores")
  @ResponseStatus(HttpStatus.CREATED)
  public PlatformStoreResponse createStore(@PathVariable UUID accountId,
      @Valid @RequestBody PlatformStoreRequest request,
      @AuthenticationPrincipal AuthPrincipal principal) {
    return platformService.createStore(accountId, request, principal);
  }

  @PutMapping("/accounts/{accountId}/stores/{storeId}")
  public PlatformStoreResponse updateStore(@PathVariable UUID accountId, @PathVariable UUID storeId,
      @Valid @RequestBody PlatformStoreRequest request,
      @AuthenticationPrincipal AuthPrincipal principal) {
    return platformService.updateStore(accountId, storeId, request, principal.userId(), principal);
  }

  @PutMapping("/accounts/{accountId}/stores/{storeId}/nickname")
  public PlatformStoreResponse updateNickname(@PathVariable UUID accountId, @PathVariable UUID storeId,
      @Valid @RequestBody UpdateStoreNicknameRequest request,
      @AuthenticationPrincipal AuthPrincipal principal) {
    return platformService.updateNickname(accountId, storeId, request, principal);
  }

  @PostMapping("/accounts/{accountId}/stores/{storeId}/enter")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void enterStore(@PathVariable UUID accountId, @PathVariable UUID storeId,
      @AuthenticationPrincipal AuthPrincipal principal) {
    platformService.recordStoreEntry(accountId, storeId, principal);
  }

  @PostMapping("/accounts/{accountId}/members")
  @ResponseStatus(HttpStatus.CREATED)
  public PlatformMemberResponse createMember(@PathVariable UUID accountId,
      @Valid @RequestBody CreatePlatformMemberRequest request,
      @AuthenticationPrincipal AuthPrincipal principal) {
    return platformService.createMember(accountId, request, principal);
  }

  @PutMapping("/accounts/{accountId}/members/{membershipId}")
  public PlatformMemberResponse updateMember(@PathVariable UUID accountId, @PathVariable UUID membershipId,
      @Valid @RequestBody UpdatePlatformMemberRequest request,
      @AuthenticationPrincipal AuthPrincipal principal) {
    return platformService.updateMember(accountId, membershipId, request, principal);
  }

  @PostMapping("/accounts/{accountId}/members/{membershipId}/transfer-ownership")
  public PlatformMemberResponse transferOwnership(@PathVariable UUID accountId, @PathVariable UUID membershipId,
      @AuthenticationPrincipal AuthPrincipal principal) {
    return platformService.transferOwnership(accountId, membershipId, principal);
  }

  @PostMapping("/accounts/{accountId}/members/{membershipId}/password-reset")
  public ForgotPasswordResponse sendPasswordReset(@PathVariable UUID accountId, @PathVariable UUID membershipId,
      @AuthenticationPrincipal AuthPrincipal principal) {
    return platformService.sendPasswordReset(accountId, membershipId, principal);
  }

  @DeleteMapping("/accounts/{accountId}/members/{membershipId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void deleteMember(@PathVariable UUID accountId, @PathVariable UUID membershipId,
      @AuthenticationPrincipal AuthPrincipal principal) {
    platformService.deleteMember(accountId, membershipId, principal);
  }

  @PostMapping("/accounts/{accountId}/billing")
  @ResponseStatus(HttpStatus.CREATED)
  public PlatformBillingRecordResponse addBilling(@PathVariable UUID accountId,
      @Valid @RequestBody CreateBillingRecordRequest request,
      @AuthenticationPrincipal AuthPrincipal principal) {
    return platformService.addBillingRecord(accountId, request, principal);
  }

  @GetMapping("/audit")
  public PlatformAuditPageResponse audit(@RequestParam(required = false) UUID accountId,
      @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "50") int size) {
    return auditService.list(accountId, page, size);
  }

  @GetMapping("/system")
  public PlatformSystemStatusResponse system() { return systemService.status(); }
}
