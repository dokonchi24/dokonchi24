package com.possaas.stores;

import com.possaas.accounts.Account;
import com.possaas.accounts.AccountRepository;
import com.possaas.billing.PlanLimits;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class StoreService {

  private final AccountRepository accountRepository;
  private final StoreRepository storeRepository;

  public StoreService(AccountRepository accountRepository, StoreRepository storeRepository) {
    this.accountRepository = accountRepository;
    this.storeRepository = storeRepository;
  }

  @Transactional(readOnly = true)
  public List<StoreResponse> listStores(UUID accountId) {
    return storeRepository.findByAccountIdAndStatusOrderByName(accountId, "ACTIVE").stream()
        .map(StoreResponse::from)
        .toList();
  }

  @Transactional
  public StoreResponse createStore(UUID accountId, StoreRequest request) {
    Account account = accountRepository.findById(accountId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));

    long currentStores = storeRepository.findByAccountIdAndStatusOrderByName(accountId, "ACTIVE").size();
    if (PlanLimits.forPlan(account.getPlan()).storesExceeded(currentStores)) {
      throw new ResponseStatusException(HttpStatus.PAYMENT_REQUIRED,
          "Tarif chegarasi: do'konlar soni yetarli emas. Tarifni yangilang.");
    }

    Store store = new Store();
    store.setAccount(account);
    store.setName(request.name().trim());
    store.setAddress(trimToNull(request.address()));
    store.setTimezone(trimToDefault(request.timezone(), "Asia/Tashkent"));
    store.setEngine(request.engine() == null ? StoreEngine.GROCERY : request.engine());
    return StoreResponse.from(storeRepository.save(store));
  }

  private String trimToNull(String value) {
    if (value == null || value.trim().isEmpty()) {
      return null;
    }
    return value.trim();
  }

  /** Витрина: телефон, место на карте, часы работы и сам факт показа покупателям. */
  @Transactional
  public StoreResponse updateStorefront(UUID accountId, UUID storeId, StorefrontRequest request) {
    Store store = storeRepository.findByIdAndAccountId(storeId, accountId)
        .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(
            org.springframework.http.HttpStatus.NOT_FOUND, "Store not found"));
    store.setPhone(trimToNull(request.phone()));
    store.setLatitude(request.latitude());
    store.setLongitude(request.longitude());
    store.setOpensAt(request.opensAt());
    store.setClosesAt(request.closesAt());
    store.setTemporarilyClosed(request.temporarilyClosed());
    store.setPublicVisible(request.publicVisible());
    store.setDeliveryEnabled(request.deliveryEnabled() == null || request.deliveryEnabled());
    store.setPickupEnabled(request.pickupEnabled() == null || request.pickupEnabled());
    store.setDeliveryFee(request.deliveryFee());
    store.setFreeDeliveryFrom(request.freeDeliveryFrom());
    store.setDeliveryRadiusKm(request.deliveryRadiusKm());
    store.setDeliveryMinutes(request.deliveryMinutes());
    return StoreResponse.from(storeRepository.saveAndFlush(store));
  }

  private String trimToDefault(String value, String defaultValue) {
    if (value == null || value.trim().isEmpty()) {
      return defaultValue;
    }
    return value.trim();
  }
}
