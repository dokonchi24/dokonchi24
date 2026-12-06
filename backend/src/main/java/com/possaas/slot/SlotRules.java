package com.possaas.slot;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Выбор одной карточки слота. Вынесено отдельно и без зависимостей на базу:
 * ровно эти правила переиспользует касса, когда кассир привязал покупателя,
 * поэтому второй реализации приоритета быть не должно.
 *
 * <p>Слот не бывает пустым: пустое место читается как поломка, поэтому, когда
 * поводов нет, остаётся приглашение показать код на кассе.
 */
public final class SlotRules {

  /** Долг считается срочным, если срок сегодня или завтра. */
  private static final int URGENT_WITHIN_DAYS = 1;

  private SlotRules() {
  }

  public enum OrderKind {
    /** Заказ на доставку или самовывоз с витрины. */
    DELIVERY,
    /** Заказ под клиента: то, чего нет на полке. */
    CUSTOMER
  }

  /**
   * Стадия заказа, уже приведённая к тому, что видит покупатель.
   * READY и ON_THE_WAY важнее остальных заказов: человеку надо выйти из дома.
   */
  public enum OrderStage {
    READY,
    ON_THE_WAY,
    COLLECTING
  }

  public record ActiveOrder(
      OrderKind kind,
      UUID id,
      OrderStage stage,
      int itemCount,
      BigDecimal amount
  ) {
  }

  public record OpenDebt(UUID id, BigDecimal outstanding, LocalDate dueDate) {
  }

  /** Всё, что известно про этого человека в этом магазине прямо сейчас. */
  public record Context(LocalDate today, List<ActiveOrder> orders, List<OpenDebt> debts) {
  }

  /** Повод карточки, выбранный правилом: тип плюс сущность, из которой он вырос. */
  public record Choice(
      SlotCardType type,
      ActiveOrder order,
      OpenDebt debt
  ) {

    /**
     * Ключ повода, а не карточки: пока повод тот же, карточка держится и показ
     * не считается заново. Долг погасили, заказ выдали — ключ исчезает сам.
     */
    public String cardKey() {
      if (order != null) {
        return type.name() + ":" + order.kind() + ":" + order.id();
      }
      if (debt != null) {
        return type.name() + ":" + debt.id();
      }
      return type.name();
    }
  }

  /**
   * Первое подходящее правило сверху вниз. Никакой карусели и никакой очереди
   * рядом: если претендентов несколько, остальные не показываются вообще.
   */
  public static Choice choose(Context context) {
    Optional<ActiveOrder> order = context.orders().stream()
        .min(Comparator
            .comparing((ActiveOrder candidate) -> candidate.stage().ordinal()));
    if (order.isPresent()) {
      return new Choice(SlotCardType.ACTIVE_ORDER, order.get(), null);
    }

    List<OpenDebt> debts = context.debts().stream()
        .sorted(Comparator.comparing(OpenDebt::dueDate))
        .toList();
    if (!debts.isEmpty()) {
      OpenDebt debt = debts.get(0);
      boolean urgent = !debt.dueDate().isAfter(context.today().plusDays(URGENT_WITHIN_DAYS));
      return new Choice(urgent ? SlotCardType.DEBT_URGENT : SlotCardType.DEBT, null, debt);
    }

    // Здесь встают точки расширения, в порядке приоритета:
    // 4 — объявление магазина (SlotCardType.STORE_ANNOUNCEMENT): понадобится фича
    //     в кабинете (текст и срок показа) и выборка активного объявления магазина;
    // 5 — персональное событие по товарам покупателя (SlotCardType.PERSONAL_PRODUCT):
    //     «снова в наличии», «изменилась цена», «осталось мало» — считается
    //     по позициям его чеков (sale_items привязанных к нему продаж).
    // Общая реклама сюда не попадает никогда: иначе на слот перестанут смотреть.

    return new Choice(SlotCardType.INVITE, null, null);
  }
}
