package com.possaas.billing;

import com.possaas.accounts.Account;
import com.possaas.accounts.AccountRepository;
import com.possaas.platform.PlatformAuditService;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Срок жизни платной подписки.
 *
 * <p>{@code Account.paidUntil} — последний оплаченный день включительно. {@code null} означает
 * «бессрочно»: такие аккаунты не понижаются никогда. Это важно для обратной совместимости —
 * до появления сроков все PRO-аккаунты выставлялись вручную и не имеют даты.
 */
@Service
public class SubscriptionService {

  /** Аккаунт не привязан к магазину, поэтому срок считаем по часовому поясу рынка. */
  public static final ZoneId BILLING_ZONE = ZoneId.of("Asia/Tashkent");

  private static final Logger log = LoggerFactory.getLogger(SubscriptionService.class);

  private final AccountRepository accountRepository;
  private final PlatformAuditService auditService;

  public SubscriptionService(AccountRepository accountRepository, PlatformAuditService auditService) {
    this.accountRepository = accountRepository;
    this.auditService = auditService;
  }

  public static LocalDate today() {
    return LocalDate.now(BILLING_ZONE);
  }

  /**
   * Понижает до FREE все PRO-аккаунты, у которых оплаченный срок закончился.
   * Данные клиента не трогаются: лимиты тарифа проверяются только при создании
   * новых магазинов и сотрудников, поэтому уже существующие продолжают работать.
   *
   * @return сколько аккаунтов понижено
   */
  @Transactional
  public int downgradeExpired() {
    LocalDate today = today();
    List<Account> expired = accountRepository.findExpiredPro(today);
    for (Account account : expired) {
      LocalDate paidUntil = account.getPaidUntil();
      account.setPlan("FREE");
      accountRepository.save(account);
      auditService.recordSystem(account.getId(), null, "ACCOUNT_PLAN_EXPIRED",
          "PRO → FREE, подписка была оплачена до " + paidUntil);
      log.info("Account {} downgraded to FREE: subscription expired on {}", account.getId(), paidUntil);
    }
    return expired.size();
  }
}
