package com.possaas.publicapi;

import com.possaas.inventory.Inventory;
import com.possaas.inventory.InventoryRepository;
import com.possaas.stores.Store;
import com.possaas.stores.StoreRepository;
import java.math.BigDecimal;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Витрина для покупателя: только магазины, которые владелец сам открыл для показа. */
@Service
public class PublicCatalogService {

  private final StoreRepository storeRepository;
  private final InventoryRepository inventoryRepository;

  public PublicCatalogService(StoreRepository storeRepository, InventoryRepository inventoryRepository) {
    this.storeRepository = storeRepository;
    this.inventoryRepository = inventoryRepository;
  }

  /** Сколько строк поиск вообще поднимает из базы, прежде чем сортировать по расстоянию. */
  private static final int SEARCH_DEPTH = 400;

  /**
   * Магазины для покупателя. Если он дал геолокацию — с расстоянием и ближайшие выше;
   * без неё — просто открытые выше, как было.
   */
  @Transactional(readOnly = true)
  public List<PublicStoreWithDistanceResponse> listStores(
      BigDecimal lat, BigDecimal lon, BigDecimal radiusKm) {
    List<PublicStoreWithDistanceResponse> stores =
        storeRepository.findByPublicVisibleTrueAndStatusIgnoreCase("ACTIVE").stream()
            .map(store -> PublicStoreWithDistanceResponse.from(
                store,
                GeoDistance.betweenKm(lat, lon, store.getLatitude(), store.getLongitude())))
            .filter(hit -> withinRadius(hit.distanceKm(), radiusKm))
            .collect(java.util.stream.Collectors.toCollection(java.util.ArrayList::new));

    stores.sort(Comparator
        // открытые сейчас — выше
        .comparing((PublicStoreWithDistanceResponse hit) ->
            !Boolean.TRUE.equals(hit.store().openNow()))
        .thenComparing(hit -> hit.distanceKm() == null ? Double.MAX_VALUE : hit.distanceKm())
        .thenComparing(hit -> hit.store().name(), String.CASE_INSENSITIVE_ORDER));
    return stores;
  }

  /**
   * Поиск товара по всем магазинам сразу: ТЗ, раздел 4.
   * Расстояние считается в Java, поэтому порядок задаётся уже после выборки —
   * база такой сортировки не умеет без расширений.
   */
  @Transactional(readOnly = true)
  public PublicSearchPageResponse searchProducts(
      String query, BigDecimal lat, BigDecimal lon, BigDecimal radiusKm, int page, int size) {
    int safePage = Math.max(0, page);
    int safeSize = Math.max(10, Math.min(size, 100));
    String needle = query == null ? "" : query.trim();

    BigDecimal[] box = boundingBox(lat, lon, radiusKm);

    List<Inventory> found = inventoryRepository.searchPublicCatalog(
        needle, box[0], box[1], box[2], box[3], PageRequest.of(0, SEARCH_DEPTH));
    boolean truncated = found.size() >= SEARCH_DEPTH;

    List<PublicSearchHitResponse> hits = found.stream()
        .map(inventory -> PublicSearchHitResponse.from(
            inventory,
            GeoDistance.betweenKm(
                lat, lon, inventory.getStore().getLatitude(), inventory.getStore().getLongitude())))
        .filter(hit -> withinRadius(hit.distanceKm(), radiusKm))
        .sorted(Comparator
            // ближайшие открытые магазины рекомендуются первыми
            .comparing((PublicSearchHitResponse hit) -> !Boolean.TRUE.equals(hit.store().openNow()))
            .thenComparing(hit -> hit.distanceKm() == null ? Double.MAX_VALUE : hit.distanceKm())
            .thenComparing(hit -> hit.product().salePrice()))
        .toList();

    int from = Math.min(safePage * safeSize, hits.size());
    int to = Math.min(from + safeSize, hits.size());
    int totalPages = (int) Math.ceil((double) hits.size() / safeSize);
    return new PublicSearchPageResponse(
        hits.subList(from, to), hits.size(), safePage, safeSize, totalPages, truncated);
  }

  /**
   * Подсказки на ввод: одинаковые названия из разных магазинов схлопываются в одну строку,
   * иначе человек увидел бы «Non 1kg» пять раз подряд.
   */
  @Transactional(readOnly = true)
  public List<SuggestionResponse> suggest(
      String query, BigDecimal lat, BigDecimal lon, BigDecimal radiusKm, int limit) {
    String needle = query == null ? "" : query.trim();
    if (needle.length() < 2) {
      return List.of();
    }
    int safeLimit = Math.max(1, Math.min(limit, 15));
    BigDecimal[] box = boundingBox(lat, lon, radiusKm);

    List<Inventory> found = inventoryRepository.searchPublicCatalog(
        needle, box[0], box[1], box[2], box[3], PageRequest.of(0, SEARCH_DEPTH));

    java.util.Map<String, List<Inventory>> byName = new java.util.LinkedHashMap<>();
    for (Inventory inventory : found) {
      Double distanceKm = GeoDistance.betweenKm(
          lat, lon, inventory.getStore().getLatitude(), inventory.getStore().getLongitude());
      if (!withinRadius(distanceKm, radiusKm)) {
        continue;
      }
      byName.computeIfAbsent(inventory.getProduct().getName(), key -> new java.util.ArrayList<>())
          .add(inventory);
    }

    return byName.entrySet().stream()
        .map(entry -> new SuggestionResponse(
            entry.getKey(),
            entry.getValue().stream()
                .map(item -> item.getProduct().getSalePrice())
                .min(BigDecimal::compareTo)
                .orElse(BigDecimal.ZERO),
            (int) entry.getValue().stream().map(item -> item.getStore().getId()).distinct().count()))
        .sorted(Comparator.comparing(SuggestionResponse::minPrice))
        .limit(safeLimit)
        .toList();
  }

  /**
   * Список покупок: по каждой строке ищем товар, раскладываем находки по магазинам
   * и отвечаем, где список закрывается целиком и во сколько это обойдётся.
   */
  @Transactional(readOnly = true)
  public BasketSearchResponse searchBasket(BasketSearchRequest request) {
    List<String> queries = request.items().stream()
        .map(item -> item == null ? "" : item.trim())
        .filter(item -> !item.isEmpty())
        .distinct()
        .toList();
    if (queries.isEmpty()) {
      return new BasketSearchResponse(List.of(), List.of());
    }

    BigDecimal[] box = boundingBox(request.lat(), request.lon(), request.radiusKm());

    // магазин -> (строка списка -> самый дешёвый подходящий товар)
    java.util.Map<UUID, Store> stores = new java.util.LinkedHashMap<>();
    java.util.Map<UUID, java.util.Map<String, Inventory>> matches = new java.util.LinkedHashMap<>();

    for (String query : queries) {
      List<Inventory> found = inventoryRepository.searchPublicCatalog(
          query, box[0], box[1], box[2], box[3], PageRequest.of(0, SEARCH_DEPTH));
      for (Inventory inventory : found) {
        Store store = inventory.getStore();
        Double distanceKm = GeoDistance.betweenKm(
            request.lat(), request.lon(), store.getLatitude(), store.getLongitude());
        if (!withinRadius(distanceKm, request.radiusKm())) {
          continue;
        }
        stores.putIfAbsent(store.getId(), store);
        java.util.Map<String, Inventory> perQuery =
            matches.computeIfAbsent(store.getId(), key -> new java.util.LinkedHashMap<>());
        Inventory current = perQuery.get(query);
        // одну строку списка может закрыть несколько товаров — берём самый дешёвый
        if (current == null
            || inventory.getProduct().getSalePrice().compareTo(current.getProduct().getSalePrice()) < 0) {
          perQuery.put(query, inventory);
        }
      }
    }

    List<BasketShopResponse> shops = new java.util.ArrayList<>();
    for (java.util.Map.Entry<UUID, Store> entry : stores.entrySet()) {
      Store store = entry.getValue();
      java.util.Map<String, Inventory> perQuery = matches.getOrDefault(entry.getKey(), java.util.Map.of());

      List<BasketLineResponse> lines = new java.util.ArrayList<>();
      List<String> missing = new java.util.ArrayList<>();
      BigDecimal total = BigDecimal.ZERO;
      for (String query : queries) {
        Inventory hit = perQuery.get(query);
        if (hit == null) {
          missing.add(query);
          continue;
        }
        lines.add(new BasketLineResponse(
            query,
            hit.getProduct().getId(),
            hit.getProduct().getName(),
            hit.getProduct().getSalePrice()));
        total = total.add(hit.getProduct().getSalePrice());
      }

      shops.add(new BasketShopResponse(
          PublicStoreResponse.from(store),
          GeoDistance.betweenKm(
              request.lat(), request.lon(), store.getLatitude(), store.getLongitude()),
          lines,
          missing,
          total,
          missing.isEmpty(),
          store.isDeliveryEnabled(),
          store.isPickupEnabled(),
          store.getDeliveryFee()));
    }

    shops.sort(Comparator
        // сначала магазины, где список закрывается целиком
        .comparing((BasketShopResponse shop) -> !shop.complete())
        .thenComparing(shop -> -shop.found().size())
        .thenComparing(BasketShopResponse::itemsAmount)
        .thenComparing(shop -> shop.distanceKm() == null ? Double.MAX_VALUE : shop.distanceKm()));
    return new BasketSearchResponse(queries, shops);
  }

  /**
   * Что покупают поблизости. Порядок — по проданному количеству,
   * цена и число магазинов — по текущим остаткам: показывать «от 5 000»
   * по товару, которого уже нигде нет, было бы обманом.
   */
  @Transactional(readOnly = true)
  public List<PopularProductResponse> popular(
      BigDecimal lat, BigDecimal lon, BigDecimal radiusKm, int limit) {
    int safeLimit = Math.max(1, Math.min(limit, 20));
    BigDecimal[] box = boundingBox(lat, lon, radiusKm);

    List<String> names = inventoryRepository
        .findPopularNames(box[0], box[1], box[2], box[3], PageRequest.of(0, safeLimit * 3)).stream()
        .map(row -> String.valueOf(row[0]))
        .toList();
    if (names.isEmpty()) {
      return List.of();
    }

    List<Inventory> offers =
        inventoryRepository.findOffersForNames(names, box[0], box[1], box[2], box[3]);

    java.util.Map<String, List<Inventory>> byName = new java.util.LinkedHashMap<>();
    for (Inventory inventory : offers) {
      Double distanceKm = GeoDistance.betweenKm(
          lat, lon, inventory.getStore().getLatitude(), inventory.getStore().getLongitude());
      if (!withinRadius(distanceKm, radiusKm)) {
        continue;
      }
      byName.computeIfAbsent(
          inventory.getProduct().getName().toLowerCase(java.util.Locale.ROOT),
          key -> new java.util.ArrayList<>()).add(inventory);
    }

    List<PopularProductResponse> popular = new java.util.ArrayList<>();
    for (String name : names) {
      List<Inventory> sameName = byName.get(name);
      if (sameName == null || sameName.isEmpty()) {
        continue;
      }
      Inventory cheapest = sameName.stream()
          .min(Comparator.comparing(item -> item.getProduct().getSalePrice()))
          .orElseThrow();
      long shopCount = sameName.stream().map(item -> item.getStore().getId()).distinct().count();
      popular.add(new PopularProductResponse(
          cheapest.getProduct().getName(),
          cheapest.getProduct().getSalePrice(),
          (int) shopCount,
          cheapest.getStore().getId(),
          cheapest.getStore().getName()));
      if (popular.size() >= safeLimit) {
        break;
      }
    }
    return popular;
  }

  /** Рамка вокруг точки покупателя: [minLat, maxLat, minLon, maxLon], все null без координат. */
  private BigDecimal[] boundingBox(BigDecimal lat, BigDecimal lon, BigDecimal radiusKm) {
    if (lat == null || lon == null || radiusKm == null) {
      return new BigDecimal[] {null, null, null, null};
    }
    double radius = radiusKm.doubleValue();
    BigDecimal dLat = BigDecimal.valueOf(GeoDistance.latDelta(radius));
    BigDecimal dLon = BigDecimal.valueOf(GeoDistance.lonDelta(radius, lat.doubleValue()));
    return new BigDecimal[] {
        lat.subtract(dLat), lat.add(dLat), lon.subtract(dLon), lon.add(dLon)
    };
  }

  /** Радиус не задан или расстояние неизвестно — магазин не отсеиваем. */
  private boolean withinRadius(Double distanceKm, BigDecimal radiusKm) {
    if (radiusKm == null || distanceKm == null) {
      return true;
    }
    return distanceKm <= radiusKm.doubleValue();
  }

  /** Карточка магазина вместе с условиями доставки — корзине нужен тариф. */
  @Transactional(readOnly = true)
  public PublicStoreWithDistanceResponse getStore(UUID storeId, BigDecimal lat, BigDecimal lon) {
    Store store = requireVisibleStore(storeId);
    return PublicStoreWithDistanceResponse.from(
        store, GeoDistance.betweenKm(lat, lon, store.getLatitude(), store.getLongitude()));
  }

  @Transactional(readOnly = true)
  public PublicProductPageResponse listProducts(UUID storeId, String query, int page, int size) {
    Store store = requireVisibleStore(storeId);
    int safePage = Math.max(0, page);
    int safeSize = Math.max(10, Math.min(size, 100));
    Page<Inventory> result = inventoryRepository.findProductCatalogPage(
        store.getAccount().getId(),
        store.getId(),
        query == null ? "" : query.trim(),
        "ALL",
        PageRequest.of(safePage, safeSize));
    return new PublicProductPageResponse(
        result.getContent().stream().map(PublicProductResponse::from).toList(),
        result.getTotalElements(),
        safePage,
        safeSize,
        result.getTotalPages());
  }

  /** Единая точка проверки «этот магазин открыт наружу» — ею же пользуется доставка. */
  @Transactional(readOnly = true)
  public Store requireVisibleStore(UUID storeId) {
    return storeRepository.findById(storeId)
        .filter(Store::isPublicVisible)
        .filter(store -> "ACTIVE".equalsIgnoreCase(store.getStatus()))
        .orElseThrow(() -> PublicErrors.of(HttpStatus.NOT_FOUND, PublicErrors.STORE_NOT_FOUND));
  }
}
