package com.possaas.debts;

import com.possaas.customers.Customer;
import com.possaas.sales.PaymentMethod;
import com.possaas.sales.Sale;
import com.possaas.stores.Store;
import com.possaas.stores.StoreRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class DebtService {

  private final StoreRepository storeRepository;
  private final DebtRepository debtRepository;
  private final DebtPaymentRepository paymentRepository;

  public DebtService(
      StoreRepository storeRepository,
      DebtRepository debtRepository,
      DebtPaymentRepository paymentRepository) {
    this.storeRepository = storeRepository;
    this.debtRepository = debtRepository;
    this.paymentRepository = paymentRepository;
  }

  @Transactional(readOnly = true)
  public List<DebtResponse> list(UUID accountId, UUID storeId, String status) {
    Store store = ensureStore(accountId, storeId);
    LocalDate today = LocalDate.now(ZoneId.of(store.getTimezone()));
    String filter = status == null ? "ALL" : status.trim().toUpperCase(Locale.ROOT);
    return debtRepository.findByAccountIdAndStoreIdOrderByDueDateAscCreatedAtDesc(accountId, storeId).stream()
        .map(debt -> new DebtWithStatus(debt, displayStatus(debt, today)))
        .filter(item -> "ALL".equals(filter) || item.status().equals(filter))
        .map(item -> DebtResponse.from(item.debt(), item.status()))
        .toList();
  }

  @Transactional(readOnly = true)
  public DebtSummaryResponse summary(UUID accountId, UUID storeId) {
    Store store = ensureStore(accountId, storeId);
    LocalDate today = LocalDate.now(ZoneId.of(store.getTimezone()));
    long active = 0;
    long dueSoon = 0;
    long overdue = 0;
    BigDecimal totalAmount = BigDecimal.ZERO;
    BigDecimal dueSoonAmount = BigDecimal.ZERO;
    BigDecimal overdueAmount = BigDecimal.ZERO;
    for (Debt debt : debtRepository.findByAccountIdAndStoreIdOrderByDueDateAscCreatedAtDesc(accountId, storeId)) {
      String state = displayStatus(debt, today);
      if ("PAID".equals(state) || "CANCELLED".equals(state)) continue;
      BigDecimal outstanding = debt.getPrincipalAmount().subtract(debt.getPaidAmount());
      active++;
      totalAmount = totalAmount.add(outstanding);
      if ("DUE_SOON".equals(state)) {
        dueSoon++;
        dueSoonAmount = dueSoonAmount.add(outstanding);
      } else if ("OVERDUE".equals(state)) {
        overdue++;
        overdueAmount = overdueAmount.add(outstanding);
      }
    }
    return new DebtSummaryResponse(
        active, dueSoon, overdue, money(totalAmount), money(dueSoonAmount), money(overdueAmount));
  }

  @Transactional
  public DebtResponse addPayment(
      UUID accountId,
      UUID storeId,
      UUID debtId,
      UUID userId,
      CreateDebtPaymentRequest request) {
    Store store = ensureStore(accountId, storeId);
    validatePaymentMethod(request.paymentMethod());
    Debt debt = debtRepository.lockDebt(accountId, storeId, debtId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Debt not found"));
    if (debt.getStatus() != DebtStatus.ACTIVE) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "Only an active debt can be paid");
    }
    BigDecimal amount = money(request.amount());
    BigDecimal outstanding = debt.getPrincipalAmount().subtract(debt.getPaidAmount());
    if (amount.compareTo(outstanding) > 0) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "Payment cannot exceed outstanding debt");
    }
    DebtPayment payment = buildPayment(debt, amount, request.paymentMethod(), userId, false);
    paymentRepository.save(payment);
    debt.setPaidAmount(money(debt.getPaidAmount().add(amount)));
    if (debt.getPaidAmount().compareTo(debt.getPrincipalAmount()) == 0) {
      debt.setStatus(DebtStatus.PAID);
    }
    debtRepository.saveAndFlush(debt);
    debt.getPayments().add(0, payment);
    LocalDate today = LocalDate.now(ZoneId.of(store.getTimezone()));
    return DebtResponse.from(debt, displayStatus(debt, today));
  }

  @Transactional
  public Debt createForSale(
      Store store,
      Sale sale,
      Customer customer,
      BigDecimal principalAmount,
      BigDecimal initiallyPaid,
      LocalDate dueDate,
      PaymentMethod initialPaymentMethod,
      UUID userId) {
    Debt debt = new Debt();
    debt.setAccount(store.getAccount());
    debt.setStore(store);
    debt.setCustomer(customer);
    debt.setSale(sale);
    debt.setPrincipalAmount(money(principalAmount));
    debt.setPaidAmount(money(initiallyPaid));
    debt.setDueDate(dueDate);
    debt = debtRepository.save(debt);
    if (initiallyPaid.signum() > 0) {
      validatePaymentMethod(initialPaymentMethod);
      paymentRepository.save(buildPayment(debt, money(initiallyPaid), initialPaymentMethod, userId, true));
    }
    return debt;
  }

  /** Непогашенный долг клиента по аккаунту. */
  @Transactional(readOnly = true)
  public BigDecimal outstandingForCustomer(UUID accountId, UUID customerId) {
    return money(debtRepository.sumOutstandingByCustomer(accountId, customerId, DebtStatus.ACTIVE));
  }

  /**
   * Лимит долга клиента (движок AUTO_PARTS): непогашенное плюс новая сумма не должны его
   * превышать. Лимит не задан — проверки нет, поэтому для существующих клиентов ничего не меняется.
   */
  @Transactional(readOnly = true)
  public void ensureWithinCreditLimit(UUID accountId, Customer customer, BigDecimal newOutstanding) {
    BigDecimal limit = customer.getCreditLimit();
    if (limit == null) {
      return;
    }
    BigDecimal current = outstandingForCustomer(accountId, customer.getId());
    BigDecimal projected = money(current.add(newOutstanding));
    if (projected.compareTo(money(limit)) > 0) {
      throw new ResponseStatusException(
          HttpStatus.CONFLICT,
          "Credit limit exceeded for %s: limit %s, current debt %s, this sale adds %s"
              .formatted(customer.getFullName(), money(limit), current, money(newOutstanding)));
    }
  }

  /** Есть ли по чеку непогашенный (не отменённый) долг — частичный возврат такого чека запрещён. */
  @Transactional(readOnly = true)
  public boolean hasOpenDebt(UUID accountId, UUID storeId, UUID saleId) {
    return debtRepository.findByAccountIdAndStoreIdAndSaleId(accountId, storeId, saleId)
        .filter(debt -> debt.getStatus() != DebtStatus.CANCELLED)
        .isPresent();
  }

  @Transactional
  public void cancelForReturn(UUID accountId, UUID storeId, UUID saleId) {
    debtRepository.findByAccountIdAndStoreIdAndSaleId(accountId, storeId, saleId).ifPresent(debt -> {
      if (debt.getPaidAmount().signum() > 0) {
        throw new ResponseStatusException(
            HttpStatus.CONFLICT,
            "Debt has payments. Refund them before returning this sale");
      }
      debt.setStatus(DebtStatus.CANCELLED);
    });
  }

  private DebtPayment buildPayment(
      Debt debt, BigDecimal amount, PaymentMethod method, UUID userId, boolean initialPayment) {
    DebtPayment payment = new DebtPayment();
    payment.setAccount(debt.getAccount());
    payment.setStore(debt.getStore());
    payment.setDebt(debt);
    payment.setAmount(amount);
    payment.setPaymentMethod(method);
    payment.setCreatedByUserId(userId);
    payment.setInitialPayment(initialPayment);
    return payment;
  }

  private String displayStatus(Debt debt, LocalDate today) {
    if (debt.getStatus() == DebtStatus.PAID) return "PAID";
    if (debt.getStatus() == DebtStatus.CANCELLED) return "CANCELLED";
    if (debt.getDueDate().isBefore(today)) return "OVERDUE";
    if (!debt.getDueDate().isAfter(today.plusDays(2))) return "DUE_SOON";
    return "ACTIVE";
  }

  private void validatePaymentMethod(PaymentMethod method) {
    if (method != PaymentMethod.CASH && method != PaymentMethod.CARD && method != PaymentMethod.TRANSFER) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid debt payment method");
    }
  }

  private Store ensureStore(UUID accountId, UUID storeId) {
    return storeRepository.findByIdAndAccountId(storeId, accountId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Store not found"));
  }

  private BigDecimal money(BigDecimal value) {
    return value.setScale(2, RoundingMode.HALF_UP);
  }

  private record DebtWithStatus(Debt debt, String status) {}
}
