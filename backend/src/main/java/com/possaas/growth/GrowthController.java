package com.possaas.growth;

import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/accounts/{accountId}/stores/{storeId}/growth-opportunities")
public class GrowthController {
  private final GrowthService growthService;

  public GrowthController(GrowthService growthService) {
    this.growthService = growthService;
  }

  @GetMapping
  public GrowthOpportunityReportResponse report(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @RequestParam(defaultValue = "30") int analysisDays) {
    return growthService.getReport(accountId, storeId, analysisDays);
  }
}
