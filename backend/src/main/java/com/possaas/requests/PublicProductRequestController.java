package com.possaas.requests;

import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** «Нет в наличии — оставить заявку»: без токена, как и весь остальной заказ с витрины. */
@RestController
@RequestMapping("/api/public/stores/{storeId}/product-requests")
public class PublicProductRequestController {

  private final PublicProductRequestService service;

  public PublicProductRequestController(PublicProductRequestService service) {
    this.service = service;
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public ProductRequestPayload.Created create(
      @PathVariable UUID storeId, @Valid @RequestBody ProductRequestPayload.Create request) {
    return service.create(storeId, request);
  }
}
