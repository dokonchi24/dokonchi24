package com.possaas.slot;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/**
 * Порядок приоритета слота: активный заказ выше срочного долга, срочный долг
 * выше обычного, а при отсутствии поводов остаётся приглашение. Та же логика
 * работает и на кассе, поэтому проверяется отдельно от эндпоинтов.
 */
class SlotRulesTests {

  private static final LocalDate TODAY = LocalDate.of(2026, 12, 6);

  @Test
  void activeOrderBeatsUrgentDebt() {
    SlotRules.Choice choice = SlotRules.choose(new SlotRules.Context(
        TODAY,
        List.of(order(SlotRules.OrderStage.COLLECTING)),
        List.of(debt(TODAY))));

    assertThat(choice.type()).isEqualTo(SlotCardType.ACTIVE_ORDER);
  }

  @Test
  void readyOrderBeatsOtherOrders() {
    SlotRules.ActiveOrder collecting = order(SlotRules.OrderStage.COLLECTING);
    SlotRules.ActiveOrder ready = order(SlotRules.OrderStage.READY);
    SlotRules.ActiveOrder onTheWay = order(SlotRules.OrderStage.ON_THE_WAY);

    assertThat(SlotRules.choose(new SlotRules.Context(
        TODAY, List.of(collecting, ready, onTheWay), List.of())).order())
        .isEqualTo(ready);

    // курьер в пути тоже важнее собираемого заказа
    assertThat(SlotRules.choose(new SlotRules.Context(
        TODAY, List.of(collecting, onTheWay), List.of())).order())
        .isEqualTo(onTheWay);
  }

  @Test
  void urgentDebtBeatsOrdinaryDebt() {
    SlotRules.OpenDebt tomorrow = debt(TODAY.plusDays(1));
    SlotRules.OpenDebt later = debt(TODAY.plusDays(9));

    SlotRules.Choice choice = SlotRules.choose(new SlotRules.Context(
        TODAY, List.of(), List.of(later, tomorrow)));

    assertThat(choice.type()).isEqualTo(SlotCardType.DEBT_URGENT);
    assertThat(choice.debt()).isEqualTo(tomorrow);
  }

  @Test
  void debtWithDistantDueDateIsNotUrgent() {
    SlotRules.Choice choice = SlotRules.choose(new SlotRules.Context(
        TODAY, List.of(), List.of(debt(TODAY.plusDays(6)))));

    assertThat(choice.type()).isEqualTo(SlotCardType.DEBT);
  }

  @Test
  void overdueDebtCountsAsUrgent() {
    SlotRules.Choice choice = SlotRules.choose(new SlotRules.Context(
        TODAY, List.of(), List.of(debt(TODAY.minusDays(3)))));

    assertThat(choice.type()).isEqualTo(SlotCardType.DEBT_URGENT);
  }

  @Test
  void withoutAnyReasonTheSlotInvitesToShowTheCode() {
    SlotRules.Choice choice =
        SlotRules.choose(new SlotRules.Context(TODAY, List.of(), List.of()));

    assertThat(choice.type()).isEqualTo(SlotCardType.INVITE);
    // ключ повода у приглашения стабилен: показ не считается заново при каждом открытии
    assertThat(choice.cardKey()).isEqualTo("INVITE");
  }

  @Test
  void cardKeyIsStableWhileTheReasonIs() {
    SlotRules.OpenDebt debt = debt(TODAY.plusDays(4));
    SlotRules.Context context = new SlotRules.Context(TODAY, List.of(), List.of(debt));

    // повторное открытие приложения даёт тот же ключ, поэтому показ не считается заново
    assertThat(SlotRules.choose(context).cardKey())
        .isEqualTo(SlotRules.choose(context).cardKey());

    // другой долг — другой повод
    assertThat(SlotRules.choose(
            new SlotRules.Context(TODAY, List.of(), List.of(debt(TODAY.plusDays(4))))).cardKey())
        .isNotEqualTo(SlotRules.choose(context).cardKey());
  }

  private SlotRules.ActiveOrder order(SlotRules.OrderStage stage) {
    return new SlotRules.ActiveOrder(
        SlotRules.OrderKind.DELIVERY, UUID.randomUUID(), stage, 3, new BigDecimal("47500"));
  }

  private SlotRules.OpenDebt debt(LocalDate dueDate) {
    return new SlotRules.OpenDebt(UUID.randomUUID(), new BigDecimal("84000"), dueDate);
  }
}
