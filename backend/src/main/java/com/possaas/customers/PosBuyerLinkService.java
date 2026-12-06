package com.possaas.customers;

import com.possaas.buyers.AppBuyer;
import com.possaas.buyers.AppBuyerRepository;
import com.possaas.buyers.BuyerCodeService;
import com.possaas.debts.DebtService;
import com.possaas.publicapi.PublicErrors;
import com.possaas.slot.SlotService;
import com.possaas.stores.Store;
import com.possaas.stores.StoreRepository;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Привязка покупателя к продаже по отсканированному коду. Кассир не набирает
 * телефон руками: он сканирует код обычным сканером, уже лежащим на прилавке.
 */
@Service
public class PosBuyerLinkService {

  private final StoreRepository storeRepository;
  private final AppBuyerRepository buyerRepository;
  private final CustomerDirectory customerDirectory;
  private final DebtService debtService;
  private final SlotService slotService;

  public PosBuyerLinkService(
      StoreRepository storeRepository,
      AppBuyerRepository buyerRepository,
      CustomerDirectory customerDirectory,
      DebtService debtService,
      SlotService slotService) {
    this.storeRepository = storeRepository;
    this.buyerRepository = buyerRepository;
    this.customerDirectory = customerDirectory;
    this.debtService = debtService;
    this.slotService = slotService;
  }

  @Transactional
  public PosBuyerResponse byCode(UUID accountId, UUID storeId, String scannedCode, String lang) {
    Store store = storeRepository.findByIdAndAccountId(storeId, accountId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Store not found"));

    String code = BuyerCodeService.normalize(scannedCode);
    AppBuyer buyer = buyerRepository.findByCode(code)
        .orElseThrow(() -> PublicErrors.of(
            HttpStatus.NOT_FOUND, PublicErrors.BUYER_CODE_UNKNOWN));

    // Клиент в аккаунте — тот же, что заводит заявка с витрины: один человек,
    // одна запись, телефон нормализован.
    Customer customer =
        customerDirectory.findOrCreate(store.getAccount(), buyer.getPhone(), buyer.fullName());

    return new PosBuyerResponse(
        CustomerResponse.from(customer),
        buyer.getCode(),
        debtService.outstandingForCustomer(accountId, customer.getId()),
        slotService.forCashier(store, customer, lang));
  }
}
