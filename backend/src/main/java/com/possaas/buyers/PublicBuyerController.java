package com.possaas.buyers;

import com.possaas.delivery.BuyerOrderResponse;
import com.possaas.delivery.DeliveryOrderService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Вход покупателя. Лежит под /api/public, потому что проходит без токена сотрудника:
 * BearerTokenAuthenticationFilter сюда не заглядывает, токен покупателя разбирается сам.
 */
@RestController
@RequestMapping("/api/public/buyer")
public class PublicBuyerController {

  private final BuyerAuthService buyerAuthService;
  private final DeliveryOrderService deliveryOrderService;
  private final BuyerReceiptService buyerReceiptService;

  public PublicBuyerController(
      BuyerAuthService buyerAuthService,
      DeliveryOrderService deliveryOrderService,
      BuyerReceiptService buyerReceiptService) {
    this.buyerAuthService = buyerAuthService;
    this.deliveryOrderService = deliveryOrderService;
    this.buyerReceiptService = buyerReceiptService;
  }

  @PostMapping("/send-code")
  public SendCodeResponse sendCode(@Valid @RequestBody BuyerAuthRequests.SendCode request) {
    return buyerAuthService.sendCode(request.phone());
  }

  @PostMapping("/verify-code")
  public BuyerSessionResponse verifyCode(@Valid @RequestBody BuyerAuthRequests.VerifyCode request) {
    return buyerAuthService.verifyCode(request);
  }

  @GetMapping("/me")
  public BuyerSessionResponse me(
      @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
    return buyerAuthService.profile(authorization);
  }

  @PutMapping("/me")
  public BuyerSessionResponse updateProfile(
      @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
      @Valid @RequestBody BuyerAuthRequests.UpdateProfile request) {
    return buyerAuthService.updateProfile(authorization, request);
  }

  @GetMapping("/orders")
  public List<BuyerOrderResponse> orders(
      @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
    return deliveryOrderService.buyerHistory(buyerAuthService.requireBuyer(authorization).getId());
  }

  /** Покупки на кассе: чек приходит сюда сам, если кассир отсканировал код покупателя. */
  @GetMapping("/receipts")
  public List<BuyerReceiptResponse> receipts(
      @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
      @RequestParam(required = false) Integer limit) {
    return buyerReceiptService.list(buyerAuthService.requireBuyer(authorization), limit);
  }

  @GetMapping("/receipts/{saleId}")
  public BuyerReceiptDetailResponse receipt(
      @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
      @PathVariable java.util.UUID saleId) {
    return buyerReceiptService.get(buyerAuthService.requireBuyer(authorization), saleId);
  }
}
