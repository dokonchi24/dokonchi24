package com.possaas.stores;

import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/accounts/{accountId}/stores")
public class StoreController {

  private final StoreService storeService;

  public StoreController(StoreService storeService) {
    this.storeService = storeService;
  }

  @GetMapping
  public List<StoreResponse> list(@PathVariable UUID accountId) {
    return storeService.listStores(accountId);
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public StoreResponse create(
      @PathVariable UUID accountId,
      @Valid @RequestBody StoreRequest request) {
    return storeService.createStore(accountId, request);
  }

  @PutMapping("/{storeId}/storefront")
  public StoreResponse updateStorefront(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @Valid @RequestBody StorefrontRequest request) {
    return storeService.updateStorefront(accountId, storeId, request);
  }
}
