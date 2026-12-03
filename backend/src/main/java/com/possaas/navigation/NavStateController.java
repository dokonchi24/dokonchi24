package com.possaas.navigation;

import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/accounts/{accountId}/stores/{storeId}/nav-state")
public class NavStateController {

  private final NavStateService navStateService;

  public NavStateController(NavStateService navStateService) {
    this.navStateService = navStateService;
  }

  @GetMapping
  public NavStateResponse get(@PathVariable UUID accountId, @PathVariable UUID storeId) {
    return navStateService.get(accountId, storeId);
  }
}
