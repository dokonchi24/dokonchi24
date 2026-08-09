package com.possaas.expenses;

import com.possaas.stores.Store;
import com.possaas.stores.StoreRepository;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ExpenseService {

  private final StoreRepository storeRepository;
  private final ExpenseRepository expenseRepository;

  public ExpenseService(StoreRepository storeRepository, ExpenseRepository expenseRepository) {
    this.storeRepository = storeRepository;
    this.expenseRepository = expenseRepository;
  }

  @Transactional(readOnly = true)
  public List<ExpenseResponse> listExpenses(UUID accountId, UUID storeId, Instant from, Instant to) {
    ensureStore(accountId, storeId);
    Instant safeTo = to == null ? Instant.now().plus(1, ChronoUnit.DAYS) : to;
    Instant safeFrom = from == null ? safeTo.minus(30, ChronoUnit.DAYS) : from;
    return expenseRepository
        .findByAccountIdAndStoreIdAndCreatedAtBetweenOrderByCreatedAtDesc(accountId, storeId, safeFrom, safeTo)
        .stream()
        .map(ExpenseResponse::from)
        .toList();
  }

  @Transactional(readOnly = true)
  public ExpensePageResponse getExpensePage(
      UUID accountId,
      UUID storeId,
      Instant from,
      Instant to,
      int page,
      int size) {
    ensureStore(accountId, storeId);
    Instant safeTo = to == null ? Instant.now().plus(1, ChronoUnit.DAYS) : to;
    Instant safeFrom = from == null ? safeTo.minus(30, ChronoUnit.DAYS) : from;
    int safePage = Math.max(0, page);
    int safeSize = Math.max(10, Math.min(size, 100));
    Page<Expense> result = expenseRepository
        .findByAccountIdAndStoreIdAndCreatedAtBetweenOrderByCreatedAtDesc(
            accountId,
            storeId,
            safeFrom,
            safeTo,
            PageRequest.of(safePage, safeSize));
    return new ExpensePageResponse(
        result.getContent().stream().map(ExpenseResponse::from).toList(),
        result.getTotalElements(),
        safePage,
        safeSize,
        result.getTotalPages(),
        expenseRepository.sumExpenses(accountId, storeId, safeFrom, safeTo));
  }

  @Transactional
  public ExpenseResponse createExpense(UUID accountId, UUID storeId, ExpenseRequest request) {
    Store store = ensureStore(accountId, storeId);
    Expense expense = new Expense();
    expense.setAccount(store.getAccount());
    expense.setStore(store);
    expense.setCreatedByUserId(request.createdByUserId());
    expense.setDescription(request.description().trim());
    expense.setAmount(request.amount().setScale(2, RoundingMode.HALF_UP));
    expense.setCategory(request.category().trim());
    expense.setPaymentMethod(request.paymentMethod());
    expense.setComment(trimToNull(request.comment()));
    return ExpenseResponse.from(expenseRepository.save(expense));
  }

  private Store ensureStore(UUID accountId, UUID storeId) {
    return storeRepository.findByIdAndAccountId(storeId, accountId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Store not found"));
  }

  private String trimToNull(String value) {
    if (value == null || value.trim().isEmpty()) {
      return null;
    }
    return value.trim();
  }
}
