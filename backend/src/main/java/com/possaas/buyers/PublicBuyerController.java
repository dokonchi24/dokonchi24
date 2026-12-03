package com.possaas.buyers;

import com.possaas.delivery.BuyerOrderResponse;
import com.possaas.delivery.DeliveryOrderService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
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

  public PublicBuyerController(
      BuyerAuthService buyerAuthService, DeliveryOrderService deliveryOrderService) {
    this.buyerAuthService = buyerAuthService;
    this.deliveryOrderService = deliveryOrderService;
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
    AppBuyer buyer = buyerAuthService.requireBuyer(authorization);
    return BuyerSessionResponse.of(buyer, null);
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
}
