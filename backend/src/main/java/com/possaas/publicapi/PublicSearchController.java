package com.possaas.publicapi;

import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Поиск товара по всем магазинам. Покупатель пишет «non» — получает магазины,
 * где этот товар есть в наличии, с ценой, расстоянием и статусом магазина.
 */
@RestController
@RequestMapping("/api/public/search")
public class PublicSearchController {

  private final PublicCatalogService publicCatalogService;

  public PublicSearchController(PublicCatalogService publicCatalogService) {
    this.publicCatalogService = publicCatalogService;
  }

  @GetMapping
  public PublicSearchPageResponse search(
      @RequestParam(defaultValue = "") String query,
      @RequestParam(required = false) BigDecimal lat,
      @RequestParam(required = false) BigDecimal lon,
      @RequestParam(required = false) BigDecimal radiusKm,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return publicCatalogService.searchProducts(query, lat, lon, radiusKm, page, size);
  }

  /** Подсказки на ввод: что вообще есть в продаже поблизости. */
  @GetMapping("/suggest")
  public List<SuggestionResponse> suggest(
      @RequestParam(defaultValue = "") String query,
      @RequestParam(required = false) BigDecimal lat,
      @RequestParam(required = false) BigDecimal lon,
      @RequestParam(required = false) BigDecimal radiusKm,
      @RequestParam(defaultValue = "8") int limit) {
    return publicCatalogService.suggest(query, lat, lon, radiusKm, limit);
  }

  /** Список покупок: где есть всё сразу и во сколько обойдётся. */
  @PostMapping("/basket")
  public BasketSearchResponse basket(@Valid @RequestBody BasketSearchRequest request) {
    return publicCatalogService.searchBasket(request);
  }

  /** Что покупают поблизости, с ценой «от» и числом магазинов. */
  @GetMapping("/popular")
  public List<PopularProductResponse> popular(
      @RequestParam(required = false) BigDecimal lat,
      @RequestParam(required = false) BigDecimal lon,
      @RequestParam(required = false) BigDecimal radiusKm,
      @RequestParam(defaultValue = "8") int limit) {
    return publicCatalogService.popular(lat, lon, radiusKm, limit);
  }
}
