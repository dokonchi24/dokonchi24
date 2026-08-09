package com.possaas.debts;

import com.possaas.auth.SmsService;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.ZonedDateTime;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.dao.DataIntegrityViolationException;

@Component
@ConditionalOnProperty(name = "app.debt-reminders.sms-enabled", havingValue = "true")
public class DebtReminderScheduler {

  private static final Logger log = LoggerFactory.getLogger(DebtReminderScheduler.class);
  private final DebtRepository debtRepository;
  private final DebtReminderRepository reminderRepository;
  private final SmsService smsService;
  private final String messageTemplate;

  public DebtReminderScheduler(
      DebtRepository debtRepository,
      DebtReminderRepository reminderRepository,
      SmsService smsService,
      @Value("${app.debt-reminders.message-template}") String messageTemplate) {
    this.debtRepository = debtRepository;
    this.reminderRepository = reminderRepository;
    this.smsService = smsService;
    this.messageTemplate = messageTemplate;
    if (messageTemplate == null
        || !messageTemplate.contains("%STORE%")
        || !messageTemplate.contains("%AMOUNT%")
        || !messageTemplate.contains("%DUE_DATE%")) {
      throw new IllegalStateException("DEBT_SMS_TEMPLATE must contain %STORE%, %AMOUNT% and %DUE_DATE%");
    }
  }

  @Scheduled(cron = "0 */15 * * * *")
  public void sendDueReminders() {
    if (!smsService.isLive()) {
      log.warn("Debt SMS reminders are enabled, but no live SMS provider is configured");
      return;
    }
    for (Debt debt : debtRepository.findByStatus(DebtStatus.ACTIVE)) {
      if (!debt.getCustomer().isSmsConsent()) continue;
      ZonedDateTime localNow = ZonedDateTime.now(java.time.ZoneId.of(debt.getStore().getTimezone()));
      if (localNow.getHour() != 10) continue;
      String reminderType = reminderType(debt.getDueDate(), localNow.toLocalDate());
      if (reminderType == null
          || reminderRepository.existsByDebtIdAndReminderTypeAndChannel(debt.getId(), reminderType, "SMS")) {
        continue;
      }
      try {
        sendOne(debt, reminderType);
      } catch (DataIntegrityViolationException duplicate) {
        log.debug("Debt reminder was already created by another instance for debt {}", debt.getId());
      }
    }
  }

  private void sendOne(Debt debt, String reminderType) {
    DebtReminder reminder = new DebtReminder();
    reminder.setAccount(debt.getAccount());
    reminder.setStore(debt.getStore());
    reminder.setDebt(debt);
    reminder.setReminderType(reminderType);
    reminder.setChannel("SMS");
    reminder.setStatus("PENDING");
    reminderRepository.saveAndFlush(reminder);
    try {
      BigDecimal outstanding = debt.getPrincipalAmount().subtract(debt.getPaidAmount())
          .setScale(0, RoundingMode.HALF_UP);
      String message = messageTemplate
          .replace("%STORE%", safeStoreName(debt.getStore().getName()))
          .replace("%AMOUNT%", outstanding.toPlainString())
          .replace("%DUE_DATE%", debt.getDueDate().format(DateTimeFormatter.ofPattern("dd.MM.yyyy")));
      smsService.sendMessage(debt.getCustomer().getPhone(), message);
      reminder.setStatus("SENT");
      reminder.setSentAt(Instant.now());
    } catch (RuntimeException exception) {
      reminder.setStatus("FAILED");
      String error = exception.getMessage();
      reminder.setErrorMessage(error == null ? exception.getClass().getSimpleName() : error.substring(0, Math.min(500, error.length())));
      log.warn("Debt reminder failed for debt {}", debt.getId(), exception);
    }
    reminderRepository.save(reminder);
  }

  private String reminderType(LocalDate dueDate, LocalDate today) {
    if (dueDate.equals(today.plusDays(2))) return "DUE_SOON";
    if (dueDate.equals(today)) return "DUE_TODAY";
    if (dueDate.equals(today.minusDays(3))) return "OVERDUE_3_DAYS";
    return null;
  }

  private String safeStoreName(String value) {
    String normalized = value == null ? "" : value.replaceAll("[\\r\\n%]", " ").trim();
    return normalized.length() <= 80 ? normalized : normalized.substring(0, 80);
  }
}
