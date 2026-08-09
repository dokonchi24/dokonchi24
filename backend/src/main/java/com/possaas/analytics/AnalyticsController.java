package com.possaas.analytics;

import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/accounts/{accountId}/stores/{storeId}/analytics")
public class AnalyticsController {

  private final AnalyticsService analyticsService;

  public AnalyticsController(AnalyticsService analyticsService) {
    this.analyticsService = analyticsService;
  }

  @GetMapping
  public AnalyticsResponse getStoreAnalytics(@PathVariable UUID accountId, @PathVariable UUID storeId) {
    return analyticsService.getStoreAnalytics(accountId, storeId);
  }

  @GetMapping("/today")
  public MetricSummaryResponse getTodaySummary(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId) {
    return analyticsService.getTodaySummary(accountId, storeId);
  }
}
