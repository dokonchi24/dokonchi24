package com.possaas.debts;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DebtReminderRepository extends JpaRepository<DebtReminder, UUID> {
  boolean existsByDebtIdAndReminderTypeAndChannel(UUID debtId, String reminderType, String channel);
}
