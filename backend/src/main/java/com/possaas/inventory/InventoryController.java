package com.possaas.inventory;

import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/accounts/{accountId}/stores/{storeId}/inventory")
public class InventoryController {

  private final InventoryService inventoryService;

  public InventoryController(InventoryService inventoryService) {
    this.inventoryService = inventoryService;
  }

  @GetMapping
  public List<InventoryResponse> list(@PathVariable UUID accountId, @PathVariable UUID storeId) {
    return inventoryService.listStoreInventory(accountId, storeId);
  }

  @GetMapping("/quick-access")
  public List<InventoryResponse> quickAccess(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId) {
    return inventoryService.listQuickAccess(accountId, storeId);
  }

  @GetMapping("/search")
  public List<InventoryResponse> search(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @RequestParam String query,
      @RequestParam(defaultValue = "20") int limit) {
    return inventoryService.searchForPos(accountId, storeId, query, limit);
  }

  @PutMapping("/{productId}")
  public InventoryResponse setQuantity(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @PathVariable UUID productId,
      @Valid @RequestBody InventoryAdjustmentRequest request) {
    return inventoryService.setQuantity(accountId, storeId, productId, request);
  }
}
