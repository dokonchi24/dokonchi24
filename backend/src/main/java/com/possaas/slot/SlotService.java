package com.possaas.slot;

import com.possaas.customers.Customer;
import com.possaas.customers.CustomerDirectory;
import com.possaas.debts.Debt;
import com.possaas.debts.DebtRepository;
import com.possaas.delivery.DeliveryOrder;
import com.possaas.delivery.DeliveryOrderRepository;
import com.possaas.delivery.DeliveryOrderStatus;
import com.possaas.orders.CustomerOrder;
import com.possaas.orders.CustomerOrderRepository;
import com.possaas.orders.CustomerOrderStatus;
import com.possaas.stores.Store;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Одно место — одна карточка. Правила считаются здесь, на сервере, и наружу
 * уходит уже готовая карточка: витрина её только рисует, а кассе достаётся
 * та же карточка по тем же правилам приоритета, без второй реализации.
 */
@Service
public class SlotService {

  /** Заказы, которые ещё требуют действий — их человек и ждёт. */
  private static final List<DeliveryOrderStatus> ACTIVE_DELIVERY = List.of(
      DeliveryOrderStatus.NEW, DeliveryOrderStatus.ACCEPTED, DeliveryOrderStatus.DELIVERING);

  private static final List<CustomerOrderStatus> ACTIVE_CUSTOMER_ORDERS = List.of(
      CustomerOrderStatus.NEW, CustomerOrderStatus.ORDERED, CustomerOrderStatus.ARRIVED);

  /** Повторные открытия приложения в течение суток считаются одним показом. */
  private static final long SHOW_WINDOW_HOURS = 24;

  private final CustomerDirectory customerDirectory;
  private final DeliveryOrderRepository deliveryOrderRepository;
  private final CustomerOrderRepository customerOrderRepository;
  private final DebtRepository debtRepository;
  private final SlotCardEventRepository eventRepository;

  public SlotService(
      CustomerDirectory customerDirectory,
      DeliveryOrderRepository deliveryOrderRepository,
      CustomerOrderRepository customerOrderRepository,
      DebtRepository debtRepository,
      SlotCardEventRepository eventRepository) {
    this.customerDirectory = customerDirectory;
    this.deliveryOrderRepository = deliveryOrderRepository;
    this.customerOrderRepository = customerOrderRepository;
    this.debtRepository = debtRepository;
    this.eventRepository = eventRepository;
  }

  /**
   * Карточка для покупателя приложения. Показ записывается: это единственный
   * элемент, по которому видно, что возвращает людей.
   */
  @Transactional
  public SlotCard forBuyer(Store store, UUID buyerId, String phone, String lang) {
    Customer customer = customerDirectory.find(store.getAccount().getId(), phone).orElse(null);
    SlotRules.Context context = context(store, customer, phone);
    SlotRules.Choice choice = SlotRules.choose(context);
    SlotCard card = render(choice, context, SlotCopy.Lang.from(lang));
    return card.withEventId(recordShow(buyerId, store.getId(), choice));
  }

  /**
   * Та же карточка для кассира: одна строка про покупателя, которого он привязал.
   * Показ не записывается — замер касается приложения, а не прилавка.
   */
  @Transactional(readOnly = true)
  public SlotCard forCashier(Store store, Customer customer, String lang) {
    SlotRules.Context context = context(store, customer, customer.getPhone());
    return render(SlotRules.choose(context), context, SlotCopy.Lang.from(lang));
  }

  /** Нажатие по карточке: только по своей записи показа. */
  @Transactional
  public void markClicked(UUID buyerId, UUID eventId) {
    eventRepository.findByIdAndBuyerId(eventId, buyerId)
        .filter(event -> event.getClickedAt() == null)
        .ifPresent(event -> event.setClickedAt(Instant.now()));
  }

  private SlotRules.Context context(Store store, Customer customer, String phone) {
    LocalDate today = LocalDate.now(ZoneId.of(store.getTimezone()));
    List<SlotRules.ActiveOrder> orders = new ArrayList<>();

    for (DeliveryOrder order :
        deliveryOrderRepository.findActiveForPhone(store.getId(), phone, ACTIVE_DELIVERY)) {
      orders.add(new SlotRules.ActiveOrder(
          SlotRules.OrderKind.DELIVERY,
          order.getId(),
          deliveryStage(order.getStatus()),
          order.getItems().size(),
          order.getTotalAmount()));
    }

    List<SlotRules.OpenDebt> debts = new ArrayList<>();
    if (customer != null) {
      for (CustomerOrder order : customerOrderRepository.findActiveForCustomer(
          store.getId(), customer.getId(), ACTIVE_CUSTOMER_ORDERS)) {
        orders.add(new SlotRules.ActiveOrder(
            SlotRules.OrderKind.CUSTOMER,
            order.getId(),
            customerOrderStage(order.getStatus()),
            order.getItems().size(),
            order.getTotalAmount()));
      }
      for (Debt debt : debtRepository.findOpenForCustomer(store.getId(), customer.getId())) {
        debts.add(new SlotRules.OpenDebt(
            debt.getId(),
            debt.getPrincipalAmount().subtract(debt.getPaidAmount()),
            debt.getDueDate()));
      }
    }

    return new SlotRules.Context(today, orders, debts);
  }

  /** Самовывоз, который магазин собрал, — это «готов к выдаче», а не «везём». */
  private SlotRules.OrderStage deliveryStage(DeliveryOrderStatus status) {
    return switch (status) {
      case DELIVERING -> SlotRules.OrderStage.ON_THE_WAY;
      case NEW, ACCEPTED -> SlotRules.OrderStage.COLLECTING;
      case DELIVERED, CANCELLED -> SlotRules.OrderStage.COLLECTING;
    };
  }

  private SlotRules.OrderStage customerOrderStage(CustomerOrderStatus status) {
    return switch (status) {
      case ARRIVED -> SlotRules.OrderStage.READY;
      case NEW, ORDERED -> SlotRules.OrderStage.COLLECTING;
      case ISSUED, CANCELLED -> SlotRules.OrderStage.COLLECTING;
    };
  }

  private SlotCard render(
      SlotRules.Choice choice, SlotRules.Context context, SlotCopy.Lang lang) {
    return switch (choice.type()) {
      case ACTIVE_ORDER -> {
        SlotRules.ActiveOrder order = choice.order();
        yield new SlotCard(
            SlotCardType.ACTIVE_ORDER,
            SlotCopy.orderTitle(lang, order.stage()),
            SlotCopy.orderText(lang, order.itemCount()),
            order.amount(),
            null,
            SlotCopy.orderAction(lang),
            "/my-orders",
            null);
      }
      case DEBT_URGENT, DEBT -> {
        SlotRules.OpenDebt debt = choice.debt();
        boolean urgent = choice.type() == SlotCardType.DEBT_URGENT;
        yield new SlotCard(
            choice.type(),
            SlotCopy.debtTitle(lang, debt.dueDate(), context.today(), urgent),
            SlotCopy.debtText(lang, debt.dueDate()),
            debt.outstanding(),
            debt.dueDate(),
            SlotCopy.debtAction(lang),
            "/receipts",
            null);
      }
      // Точки расширения. Повод для них ещё не собирается в SlotRules.choose,
      // поэтому сюда попасть нельзя: когда их включат, здесь появится отрисовка.
      case STORE_ANNOUNCEMENT, PERSONAL_PRODUCT -> throw new IllegalStateException(
          "Карточка " + choice.type() + " ещё не реализована: см. SlotRules.choose");
      case INVITE -> new SlotCard(
          SlotCardType.INVITE,
          SlotCopy.inviteTitle(lang),
          SlotCopy.inviteText(lang),
          null,
          null,
          SlotCopy.inviteAction(lang),
          "/profile",
          null);
    };
  }

  /**
   * Один показ на повод в сутки: карточка держится, пока повод не исчез,
   * и каждое открытие приложения не должно выглядеть как новый показ.
   */
  private UUID recordShow(UUID buyerId, UUID storeId, SlotRules.Choice choice) {
    String cardKey = choice.cardKey();
    Instant since = Instant.now().minus(SHOW_WINDOW_HOURS, ChronoUnit.HOURS);
    Optional<SlotCardEvent> existing = eventRepository
        .findTopByBuyerIdAndCardKeyAndShownAtAfterOrderByShownAtDesc(buyerId, cardKey, since);
    if (existing.isPresent()) {
      return existing.get().getId();
    }
    SlotCardEvent event =
        new SlotCardEvent(buyerId, storeId, choice.type(), cardKey);
    return eventRepository.saveAndFlush(event).getId();
  }
}
