package com.possaas.billing;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Раз в час снимает PRO с аккаунтов, у которых закончился оплаченный срок.
 * Ежечасно, а не раз в сутки, чтобы после продления/окончания клиент не ждал до ночи.
 */
@Component
@ConditionalOnProperty(name = "app.subscription.auto-downgrade", havingValue = "true", matchIfMissing = true)
public class SubscriptionExpiryScheduler {

  private final SubscriptionService subscriptionService;

  public SubscriptionExpiryScheduler(SubscriptionService subscriptionService) {
    this.subscriptionService = subscriptionService;
  }

  @Scheduled(cron = "0 5 * * * *", zone = "Asia/Tashkent")
  public void downgradeExpiredSubscriptions() {
    subscriptionService.downgradeExpired();
  }
}
