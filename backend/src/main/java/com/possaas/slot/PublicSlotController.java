package com.possaas.slot;

import com.possaas.buyers.AppBuyer;
import com.possaas.buyers.BuyerAuthService;
import com.possaas.publicapi.PublicCatalogService;
import com.possaas.stores.Store;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Слот главного экрана. Лежит под /api/public, потому что проходит без токена
 * сотрудника; токен покупателя обязателен — без него нет человека, про которого
 * карточка. Гостю витрина показывает своё приглашение войти, а не чужой слот.
 */
@RestController
@RequestMapping("/api/public/stores/{storeId}/slot")
public class PublicSlotController {

  private final PublicCatalogService publicCatalogService;
  private final BuyerAuthService buyerAuthService;
  private final SlotService slotService;

  public PublicSlotController(
      PublicCatalogService publicCatalogService,
      BuyerAuthService buyerAuthService,
      SlotService slotService) {
    this.publicCatalogService = publicCatalogService;
    this.buyerAuthService = buyerAuthService;
    this.slotService = slotService;
  }

  @GetMapping
  public SlotCard card(
      @PathVariable UUID storeId,
      @RequestParam(required = false) String lang,
      @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
    Store store = publicCatalogService.requireVisibleStore(storeId);
    AppBuyer buyer = buyerAuthService.requireBuyer(authorization);
    return slotService.forBuyer(store, buyer.getId(), buyer.getPhone(), lang);
  }

  @PostMapping("/{eventId}/click")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void click(
      @PathVariable UUID storeId,
      @PathVariable UUID eventId,
      @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
    publicCatalogService.requireVisibleStore(storeId);
    AppBuyer buyer = buyerAuthService.requireBuyer(authorization);
    slotService.markClicked(buyer.getId(), eventId);
  }
}
