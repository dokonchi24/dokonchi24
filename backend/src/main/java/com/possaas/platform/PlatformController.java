package com.possaas.platform;

import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/platform/accounts")
public class PlatformController {

  private final PlatformService platformService;

  public PlatformController(PlatformService platformService) {
    this.platformService = platformService;
  }

  @GetMapping
  public List<PlatformAccountResponse> list() {
    return platformService.listAccounts();
  }

  @PatchMapping("/{accountId}/plan")
  public PlatformAccountResponse updatePlan(
      @PathVariable UUID accountId,
      @Valid @RequestBody UpdatePlanRequest request) {
    return platformService.updatePlan(accountId, request);
  }
}
