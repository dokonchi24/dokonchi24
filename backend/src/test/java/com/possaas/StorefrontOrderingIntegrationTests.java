package com.possaas;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Витрина по ТЗ: самовывоз и доставка, отдельная стоимость доставки, зона,
 * поиск товара по всем магазинам и аккаунт покупателя.
 */
@ActiveProfiles("test")
@AutoConfigureMockMvc
@SpringBootTest
class StorefrontOrderingIntegrationTests {

  @Autowired private MockMvc mockMvc;
  @Autowired private ObjectMapper objectMapper;

  private final List<Shop> opened = new ArrayList<>();

  @AfterEach
  void hidePublishedShops() throws Exception {
    for (Shop shop : opened) {
      putJson(shop.base + "/storefront", shop.token, """
          {"publicVisible":false,"temporarilyClosed":false}
          """, 200);
    }
    opened.clear();
  }

  @Test
  void pickupCostsNothingAndDeliveryAddsItsFee() throws Exception {
    Shop shop = openShop("pickup-owner@example.com", "Olib ketish do'koni", "4780000009201", 20,
        """
        {"phone":"+998901234567","opensAt":"00:00:00","closesAt":"23:59:00",
         "temporarilyClosed":false,"publicVisible":true,
         "latitude":41.311,"longitude":69.240,
         "deliveryEnabled":true,"pickupEnabled":true,"deliveryFee":10000}
        """);

    // расчёт до оформления: самовывоз — без доставки
    JsonNode pickupQuote = getPublic(
        "/api/public/stores/" + shop.storeId + "/delivery-orders/quote"
            + "?fulfillment=PICKUP&itemsAmount=45000", 200);
    assertThat(pickupQuote.get("deliveryFee").decimalValue()).isEqualByComparingTo("0");
    assertThat(pickupQuote.get("totalAmount").decimalValue()).isEqualByComparingTo("45000");

    // и с доставкой — ровно как в таблице ТЗ: 45 000 + 10 000 = 55 000
    JsonNode deliveryQuote = getPublic(
        "/api/public/stores/" + shop.storeId + "/delivery-orders/quote"
            + "?fulfillment=DELIVERY&itemsAmount=45000", 200);
    assertThat(deliveryQuote.get("deliveryFee").decimalValue()).isEqualByComparingTo("10000.00");
    assertThat(deliveryQuote.get("totalAmount").decimalValue()).isEqualByComparingTo("55000.00");

    // самовывоз оформляется без адреса
    JsonNode pickup = postJson("/api/public/stores/" + shop.storeId + "/delivery-orders", null, """
        {"buyerName":"Aziz","buyerPhone":"+998901112255","fulfillment":"PICKUP",
         "items":[{"productId":"%s","quantity":9}]}
        """.formatted(shop.productId), 201);
    assertThat(pickup.get("fulfillment").asText()).isEqualTo("PICKUP");
    assertThat(pickup.get("itemsAmount").decimalValue()).isEqualByComparingTo("45000.00");
    assertThat(pickup.get("deliveryFee").decimalValue()).isEqualByComparingTo("0.00");
    assertThat(pickup.get("totalAmount").decimalValue()).isEqualByComparingTo("45000.00");

    // доставка без адреса — отказ
    postJson("/api/public/stores/" + shop.storeId + "/delivery-orders", null, """
        {"buyerName":"Aziz","buyerPhone":"+998901112256","fulfillment":"DELIVERY",
         "items":[{"productId":"%s","quantity":1}]}
        """.formatted(shop.productId), 400);

    // доставка с адресом — тариф лёг отдельной строкой
    JsonNode delivery = postJson("/api/public/stores/" + shop.storeId + "/delivery-orders", null, """
        {"buyerName":"Aziz","buyerPhone":"+998901112257","fulfillment":"DELIVERY",
         "address":"Chilonzor 5","items":[{"productId":"%s","quantity":9}]}
        """.formatted(shop.productId), 201);
    assertThat(delivery.get("itemsAmount").decimalValue()).isEqualByComparingTo("45000.00");
    assertThat(delivery.get("deliveryFee").decimalValue()).isEqualByComparingTo("10000.00");
    assertThat(delivery.get("totalAmount").decimalValue()).isEqualByComparingTo("55000.00");

    // магазин видит, что первый заказ забирают сами
    JsonNode page = getJson(shop.base + "/delivery-orders", shop.token, 200);
    assertThat(page.get("total").asLong()).isEqualTo(2);
  }

  @Test
  void freeDeliveryThresholdAndZoneAreEnforced() throws Exception {
    Shop shop = openShop("zone-owner@example.com", "Hudud do'koni", "4780000009202", 50,
        """
        {"phone":"+998901234567","opensAt":"00:00:00","closesAt":"23:59:00",
         "temporarilyClosed":false,"publicVisible":true,
         "latitude":41.311,"longitude":69.240,
         "deliveryEnabled":true,"pickupEnabled":false,
         "deliveryFee":10000,"freeDeliveryFrom":100000,"deliveryRadiusKm":3}
        """);

    // ниже порога — доставка платная
    assertThat(getPublic("/api/public/stores/" + shop.storeId
        + "/delivery-orders/quote?fulfillment=DELIVERY&itemsAmount=50000", 200)
        .get("deliveryFee").decimalValue()).isEqualByComparingTo("10000.00");

    // от порога — бесплатная
    assertThat(getPublic("/api/public/stores/" + shop.storeId
        + "/delivery-orders/quote?fulfillment=DELIVERY&itemsAmount=100000", 200)
        .get("deliveryFee").decimalValue()).isEqualByComparingTo("0");

    // самовывоз магазин отключил
    postJson("/api/public/stores/" + shop.storeId + "/delivery-orders", null, """
        {"buyerName":"Aziz","buyerPhone":"+998901112266","fulfillment":"PICKUP",
         "items":[{"productId":"%s","quantity":1}]}
        """.formatted(shop.productId), 400);

    // адрес за пределами зоны: ~11 км от магазина при радиусе 3 км
    JsonNode farQuote = getPublic("/api/public/stores/" + shop.storeId
        + "/delivery-orders/quote?fulfillment=DELIVERY&itemsAmount=50000&lat=41.41&lon=69.24", 200);
    assertThat(farQuote.get("insideZone").asBoolean()).isFalse();
    assertThat(farQuote.get("distanceKm").asDouble()).isGreaterThan(9.0);

    postJson("/api/public/stores/" + shop.storeId + "/delivery-orders", null, """
        {"buyerName":"Aziz","buyerPhone":"+998901112267","fulfillment":"DELIVERY",
         "address":"Juda uzoq ko'cha","latitude":41.41,"longitude":69.24,
         "items":[{"productId":"%s","quantity":1}]}
        """.formatted(shop.productId), 400);

    // внутри зоны — принимается
    postJson("/api/public/stores/" + shop.storeId + "/delivery-orders", null, """
        {"buyerName":"Aziz","buyerPhone":"+998901112268","fulfillment":"DELIVERY",
         "address":"Yaqin ko'cha","latitude":41.315,"longitude":69.244,
         "items":[{"productId":"%s","quantity":1}]}
        """.formatted(shop.productId), 201);
  }

  @Test
  void productSearchFindsNearbyShopsThatHaveItInStock() throws Exception {
    // один товар с одинаковым названием в двух магазинах на разном расстоянии
    Shop near = openShop("search-near@example.com", "Yaqin do'kon", "4780000009203", 5,
        """
        {"opensAt":"00:00:00","closesAt":"23:59:00","temporarilyClosed":false,
         "publicVisible":true,"latitude":41.311,"longitude":69.240}
        """);
    Shop far = openShop("search-far@example.com", "Uzoq do'kon", "4780000009204", 5,
        """
        {"opensAt":"00:00:00","closesAt":"23:59:00","temporarilyClosed":false,
         "publicVisible":true,"latitude":41.370,"longitude":69.240}
        """);

    JsonNode found = getPublic("/api/public/search?query=Qidiruvnon&lat=41.311&lon=69.240", 200);
    assertThat(found.get("total").asLong()).isEqualTo(2);

    // ближайший магазин — первым
    JsonNode first = found.get("items").get(0);
    assertThat(first.get("store").get("id").asText()).isEqualTo(near.storeId);
    assertThat(first.get("distanceKm").asDouble()).isLessThan(1.0);
    assertThat(first.get("product").get("salePrice").decimalValue()).isEqualByComparingTo("5000.00");
    assertThat(first.get("store").get("openNow").asBoolean()).isTrue();

    JsonNode second = found.get("items").get(1);
    assertThat(second.get("store").get("id").asText()).isEqualTo(far.storeId);
    assertThat(second.get("distanceKm").asDouble()).isGreaterThan(5.0);

    // радиус отсекает дальний магазин
    JsonNode narrowed =
        getPublic("/api/public/search?query=Qidiruvnon&lat=41.311&lon=69.240&radiusKm=2", 200);
    assertThat(narrowed.get("total").asLong()).isEqualTo(1);

    // список магазинов приходит с расстоянием
    JsonNode stores = getPublic("/api/public/stores?lat=41.311&lon=69.240", 200);
    JsonNode nearEntry = null;
    for (JsonNode entry : stores) {
      if (entry.get("store").get("id").asText().equals(near.storeId)) {
        nearEntry = entry;
      }
    }
    assertThat(nearEntry).isNotNull();
    assertThat(nearEntry.get("distanceKm").asDouble()).isLessThan(1.0);

    // товара, которого нет, поиск не придумывает
    assertThat(getPublic("/api/public/search?query=Yo-q-bunday-tovar", 200)
        .get("total").asLong()).isEqualTo(0);
  }

  @Test
  void buyerSignsInByPhoneAndSeesOwnOrderHistory() throws Exception {
    Shop shop = openShop("buyer-history@example.com", "Tarix do'koni", "4780000009205", 10,
        """
        {"opensAt":"00:00:00","closesAt":"23:59:00","temporarilyClosed":false,
         "publicVisible":true,"latitude":41.311,"longitude":69.240,"deliveryFee":7000}
        """);

    // код приходит в SMS; пока шлюз не подключён, он возвращается в ответе
    JsonNode sent = postJson("/api/public/buyer/send-code", null,
        """
        {"phone":"901112299"}
        """, 200);
    assertThat(sent.get("newBuyer").asBoolean()).isTrue();
    String code = sent.get("devCode").asText();
    assertThat(code).hasSize(6);

    // неверный код не пускает
    postJson("/api/public/buyer/verify-code", null, """
        {"phone":"901112299","code":"000000","firstName":"Aziz"}
        """, 401);

    JsonNode session = postJson("/api/public/buyer/verify-code", null, """
        {"phone":"901112299","code":"%s","firstName":"Aziz","lastName":"Karimov"}
        """.formatted(code), 200);
    String buyerToken = session.get("token").asText();
    // телефон приведён к единому виду
    assertThat(session.get("phone").asText()).isEqualTo("+998901112299");

    // заказ с токеном: имя и телефон берутся из профиля, в теле их можно не слать
    postJson("/api/public/stores/" + shop.storeId + "/delivery-orders", buyerToken, """
        {"buyerName":"-","buyerPhone":"-","fulfillment":"DELIVERY","address":"Chilonzor 1",
         "items":[{"productId":"%s","quantity":2}]}
        """.formatted(shop.productId), 201);

    JsonNode history = getJson("/api/public/buyer/orders", buyerToken, 200);
    assertThat(history).hasSize(1);
    assertThat(history.get(0).get("storeName").asText()).isEqualTo("Tarix do'koni");
    assertThat(history.get(0).get("deliveryFee").decimalValue()).isEqualByComparingTo("7000.00");
    assertThat(history.get(0).get("totalAmount").decimalValue()).isEqualByComparingTo("17000.00");

    // магазин видит заказ под настоящим именем покупателя
    JsonNode order = getJson(shop.base + "/delivery-orders", shop.token, 200).get("items").get(0);
    assertThat(order.get("buyerName").asText()).isEqualTo("Aziz Karimov");
    assertThat(order.get("buyerPhone").asText()).isEqualTo("+998901112299");

    // без токена история не отдаётся
    mockMvc.perform(get("/api/public/buyer/orders")).andExpect(status().is(401));
  }

  @Test
  void shopRepresentativePhoneIsStoredOnceAndConflictsCleanly() throws Exception {
    JsonNode auth = postJson("/api/auth/register-account", null, """
        {"accountName":"Vakil","storeName":"Vakil do'koni","timezone":"Asia/Tashkent",
         "ownerName":"Vakil","phone":"901119900","email":"rep-phone@example.com",
         "password":"change-me-12345"}
        """, 201);
    String base = "/api/accounts/" + auth.get("accountId").asText()
        + "/stores/" + auth.get("storeId").asText();

    // телефон представителя стал контактом магазина и приведён к единому виду
    JsonNode stores = getJson(base.substring(0, base.indexOf("/stores")) + "/stores",
        auth.get("token").asText(), 200);
    assertThat(stores.get(0).get("phone").asText()).isEqualTo("+998901119900");

    // второй магазин с тем же телефоном: понятный конфликт, а не 500 от базы
    postJson("/api/auth/register-account", null, """
        {"accountName":"Vakil 2","storeName":"Ikkinchi do'kon","timezone":"Asia/Tashkent",
         "ownerName":"Vakil 2","phone":"+998 90 111 99 00","email":"rep-phone-2@example.com",
         "password":"change-me-12345"}
        """, 409);
  }

  @Test
  void basketSearchFindsTheShopThatCoversTheWholeList() throws Exception {
    // в первом магазине есть оба товара, во втором только один
    Shop full = openShop("basket-full@example.com", "To'liq do'kon", "4780000009301", 10,
        """
        {"opensAt":"00:00:00","closesAt":"23:59:00","temporarilyClosed":false,
         "publicVisible":true,"latitude":41.311,"longitude":69.240}
        """);
    addProduct(full, "Savat-sut 1l", "4780000009311", 14000);

    Shop partial = openShop("basket-part@example.com", "Yarim do'kon", "4780000009302", 10,
        """
        {"opensAt":"00:00:00","closesAt":"23:59:00","temporarilyClosed":false,
         "publicVisible":true,"latitude":41.315,"longitude":69.244}
        """);

    JsonNode basket = postPublic("/api/public/search/basket", """
        {"items":["Qidiruvnon","Savat-sut"],"lat":41.311,"lon":69.240}
        """, 200);

    JsonNode first = basket.get("shops").get(0);
    assertThat(first.get("store").get("id").asText()).isEqualTo(full.storeId);
    assertThat(first.get("complete").asBoolean()).isTrue();
    assertThat(first.get("missing")).isEmpty();
    // 5000 за хлеб + 14000 за молоко
    assertThat(first.get("itemsAmount").decimalValue()).isEqualByComparingTo("19000.00");
    assertThat(first.get("found")).hasSize(2);

    // магазин с неполным списком ушёл ниже и честно показывает, чего не хватает
    JsonNode second = basket.get("shops").get(1);
    assertThat(second.get("store").get("id").asText()).isEqualTo(partial.storeId);
    assertThat(second.get("complete").asBoolean()).isFalse();
    assertThat(second.get("missing").get(0).asText()).isEqualTo("Savat-sut");
  }

  @Test
  void popularShowsPriceFromAndHowManyShopsHaveIt() throws Exception {
    Shop cheap = openShop("popular-cheap@example.com", "Arzon do'kon", "4780000009303", 10,
        """
        {"opensAt":"00:00:00","closesAt":"23:59:00","temporarilyClosed":false,
         "publicVisible":true,"latitude":41.311,"longitude":69.240}
        """);
    Shop pricey = openShop("popular-pricey@example.com", "Qimmat do'kon", "4780000009304", 10,
        """
        {"opensAt":"00:00:00","closesAt":"23:59:00","temporarilyClosed":false,
         "publicVisible":true,"latitude":41.312,"longitude":69.241}
        """);
    // в дорогом магазине тот же товар дороже
    putJson(pricey.base + "/products/" + pricey.productId, pricey.token, """
        {"barcode":"4780000009304","name":"Qidiruvnon 1kg","productType":"PIECE","unit":"PCS",
         "purchasePrice":3000,"salePrice":9000}
        """, 200);

    // популярность считается по продажам — продаём товар в дешёвом магазине
    postJson(cheap.base + "/sales", cheap.token, """
        {"items":[{"productId":"%s","quantity":3}],"paymentMethod":"CASH"}
        """.formatted(cheap.productId), 201);

    JsonNode popular = getPublic("/api/public/search/popular?lat=41.311&lon=69.240", 200);
    JsonNode bread = null;
    for (JsonNode entry : popular) {
      if (entry.get("name").asText().startsWith("Qidiruvnon")) {
        bread = entry;
      }
    }
    assertThat(bread).isNotNull();
    // цена «от» — самая дешёвая из доступных, и видно, в скольких магазинах товар есть
    assertThat(bread.get("minPrice").decimalValue()).isEqualByComparingTo("5000.00");
    assertThat(bread.get("shopCount").asInt()).isGreaterThanOrEqualTo(2);
    assertThat(bread.get("cheapestStoreId").asText()).isEqualTo(cheap.storeId);
  }

  @Test
  void buyerAsksForAPartThatIsNotOnTheShelf() throws Exception {
    Shop shop = openShop("request-owner@example.com", "So'rov do'koni", "4780000009305", 1,
        """
        {"opensAt":"00:00:00","closesAt":"23:59:00","temporarilyClosed":false,
         "publicVisible":true,"latitude":41.311,"longitude":69.240}
        """);

    JsonNode created = postPublic(
        "/api/public/stores/" + shop.storeId + "/product-requests", """
        {"buyerName":"Aziz","buyerPhone":"901113344","note":"Nexia uchun kerak",
         "items":[{"name":"Tormoz kolodka","brand":"TRW","partNumber":"GDB1330","quantity":2}]}
        """, 201);
    assertThat(created.get("requestId").isNull()).isFalse();
    assertThat(created.get("storeName").asText()).isEqualTo("So'rov do'koni");

    // магазин видит заявку там же, где ведёт заказы под клиента
    JsonNode orders = getJson(shop.base + "/customer-orders/page", shop.token, 200);
    assertThat(orders.get("total").asLong()).isEqualTo(1);
    JsonNode order = orders.get("items").get(0);
    assertThat(order.get("customerName").asText()).isEqualTo("Aziz");
    assertThat(order.get("note").asText()).contains("Ilovadan so'rov");
    assertThat(order.get("items").get(0).get("partNumberRaw").asText()).isEqualTo("GDB1330");

    // телефон нормализован — повторная заявка не плодит второго клиента
    postPublic("/api/public/stores/" + shop.storeId + "/product-requests", """
        {"buyerName":"Aziz","buyerPhone":"+998 90 111 33 44",
         "items":[{"name":"Rulman","quantity":1}]}
        """, 201);
    JsonNode customers = getJson(shop.base + "/customers", shop.token, 200);
    assertThat(customers).hasSize(1);
  }

  @Test
  void storefrontHidesExactStockAndReportsLevel() throws Exception {
    Shop plenty = openShop("stock-plenty@example.com", "Ko'p do'kon", "4780000009307", 40,
        """
        {"opensAt":"00:00:00","closesAt":"23:59:00","temporarilyClosed":false,
         "publicVisible":true,"latitude":41.311,"longitude":69.240}
        """);
    Shop few = openShop("stock-few@example.com", "Oz do'kon", "4780000009308", 3,
        """
        {"opensAt":"00:00:00","closesAt":"23:59:00","temporarilyClosed":false,
         "publicVisible":true,"latitude":41.311,"longitude":69.240}
        """);

    JsonNode plentyItem = getPublic(
        "/api/public/stores/" + plenty.storeId + "/products", 200).get("items").get(0);
    // точного остатка наружу нет — ни конкуренту, ни покупателю он не нужен
    assertThat(plentyItem.has("quantity")).isFalse();
    assertThat(plentyItem.get("stockLevel").asText()).isEqualTo("IN_STOCK");
    // потолок счётчика в корзине ограничен, но реального числа не выдаёт
    assertThat(plentyItem.get("maxOrderQuantity").decimalValue()).isEqualByComparingTo("20");

    JsonNode fewItem = getPublic(
        "/api/public/stores/" + few.storeId + "/products", 200).get("items").get(0);
    assertThat(fewItem.get("stockLevel").asText()).isEqualTo("LOW");
    assertThat(fewItem.get("maxOrderQuantity").decimalValue()).isEqualByComparingTo("3.000");
  }

  @Test
  void storefrontErrorsComeBackAsCodesNotUzbekText() throws Exception {
    Shop shop = openShop("error-codes@example.com", "Kodlar do'koni", "4780000009309", 1,
        """
        {"opensAt":"00:00:00","closesAt":"23:59:00","temporarilyClosed":false,
         "publicVisible":true,"latitude":41.311,"longitude":69.240,
         "deliveryEnabled":true,"pickupEnabled":false}
        """);

    // доставка без адреса
    errorMessage(post("/api/public/stores/" + shop.storeId + "/delivery-orders")
        .contentType(MediaType.APPLICATION_JSON)
        .content("""
            {"buyerName":"Aziz","buyerPhone":"+998901112299","fulfillment":"DELIVERY",
             "items":[{"productId":"%s","quantity":1}]}
            """.formatted(shop.productId)), 400)
        .isEqualTo("error.address_required");

    // самовывоз магазин отключил
    errorMessage(post("/api/public/stores/" + shop.storeId + "/delivery-orders")
        .contentType(MediaType.APPLICATION_JSON)
        .content("""
            {"buyerName":"Aziz","buyerPhone":"+998901112299","fulfillment":"PICKUP",
             "items":[{"productId":"%s","quantity":1}]}
            """.formatted(shop.productId)), 400)
        .isEqualTo("error.pickup_not_available");

    // остатка не хватает — код с названием товара через черту
    errorMessage(post("/api/public/stores/" + shop.storeId + "/delivery-orders")
        .contentType(MediaType.APPLICATION_JSON)
        .content("""
            {"buyerName":"Aziz","buyerPhone":"+998901112299","fulfillment":"DELIVERY",
             "address":"Chilonzor 1","items":[{"productId":"%s","quantity":9}]}
            """.formatted(shop.productId)), 409)
        .isEqualTo("error.out_of_stock|Qidiruvnon 1kg");

    // телефон не узбекский
    errorMessage(post("/api/public/buyer/send-code")
        .contentType(MediaType.APPLICATION_JSON)
        .content("""
            {"phone":"12345"}
            """), 400)
        .isEqualTo("error.phone_invalid");
  }

  @Test
  void storeWarnsThatItClosesSoon() throws Exception {
    // закрытие через полчаса от текущего времени в Ташкенте
    java.time.LocalTime now = java.time.LocalTime.now(java.time.ZoneId.of("Asia/Tashkent"));
    java.time.LocalTime closes = now.plusMinutes(30);
    Shop shop = openShop("closing-soon@example.com", "Yopilayotgan do'kon", "4780000009306", 5,
        """
        {"opensAt":"%s","closesAt":"%s","temporarilyClosed":false,
         "publicVisible":true,"latitude":41.311,"longitude":69.240}
        """.formatted(now.minusHours(2).withSecond(0).withNano(0), closes.withSecond(0).withNano(0)));

    JsonNode card = getPublic("/api/public/stores/" + shop.storeId, 200).get("store");
    assertThat(card.get("openNow").asBoolean()).isTrue();
    assertThat(card.get("minutesToClose").asInt()).isBetween(25, 31);
  }

  private record Shop(String token, String accountId, String storeId, String productId, String base) {}

  private void addProduct(Shop shop, String name, String barcode, int price) throws Exception {
    JsonNode product = postJson(shop.base + "/products", shop.token, """
        {"barcode":"%s","name":"%s","productType":"PIECE","unit":"PCS",
         "purchasePrice":1000,"salePrice":%d}
        """.formatted(barcode, name, price), 201);
    putJson(shop.base + "/inventory/" + product.get("id").asText(), shop.token, """
        {"quantity":10,"reason":"Initial stock"}
        """, 200);
  }

  /**
   * Витрина отдаёт код ошибки; текст подбирает клиент по языку интерфейса.
   * MockMvc не делает форвард на /error, поэтому тело ответа тут пустое —
   * код читаем из самого исключения, как его увидит настоящий контейнер.
   */
  private org.assertj.core.api.AbstractStringAssert<?> errorMessage(
      org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder request,
      int expectedStatus) throws Exception {
    Exception resolved = mockMvc.perform(request)
        .andExpect(status().is(expectedStatus)).andReturn().getResolvedException();
    assertThat(resolved).isNotNull();
    String reason = resolved instanceof org.springframework.web.server.ResponseStatusException failure
        ? failure.getReason()
        : resolved.getMessage();
    return assertThat(reason);
  }

  private JsonNode postPublic(String path, String body, int expectedStatus) throws Exception {
    String response = mockMvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().is(expectedStatus)).andReturn().getResponse().getContentAsString();
    return response.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(response);
  }

  private Shop openShop(String email, String storeName, String barcode, int quantity, String storefront)
      throws Exception {
    JsonNode auth = postJson("/api/auth/register-account", null, """
        {
          "accountName":"Vitrina",
          "storeName":"%s",
          "timezone":"Asia/Tashkent",
          "ownerName":"Owner",
          "email":"%s",
          "password":"change-me-12345"
        }
        """.formatted(storeName, email), 201);
    String token = auth.get("token").asText();
    String accountId = auth.get("accountId").asText();
    String storeId = auth.get("storeId").asText();
    String base = "/api/accounts/" + accountId + "/stores/" + storeId;

    JsonNode product = postJson(base + "/products", token, """
        {"barcode":"%s","name":"Qidiruvnon 1kg","productType":"PIECE","unit":"PCS",
         "purchasePrice":3000,"salePrice":5000}
        """.formatted(barcode), 201);
    String productId = product.get("id").asText();
    putJson(base + "/inventory/" + productId, token, """
        {"quantity":%d,"reason":"Initial stock"}
        """.formatted(quantity), 200);
    putJson(base + "/storefront", token, storefront, 200);

    Shop shop = new Shop(token, accountId, storeId, productId, base);
    opened.add(shop);
    return shop;
  }

  private JsonNode getPublic(String path, int expectedStatus) throws Exception {
    String response = mockMvc.perform(get(path))
        .andExpect(status().is(expectedStatus)).andReturn().getResponse().getContentAsString();
    return response.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(response);
  }

  private JsonNode getJson(String path, String token, int expectedStatus) throws Exception {
    String response = mockMvc.perform(get(path).header("Authorization", "Bearer " + token))
        .andExpect(status().is(expectedStatus)).andReturn().getResponse().getContentAsString();
    return response.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(response);
  }

  private JsonNode postJson(String path, String token, String body, int expectedStatus)
      throws Exception {
    var request = post(path).contentType(MediaType.APPLICATION_JSON).content(body);
    if (token != null) {
      request.header("Authorization", "Bearer " + token);
    }
    String response = mockMvc.perform(request).andExpect(status().is(expectedStatus))
        .andReturn().getResponse().getContentAsString();
    return response.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(response);
  }

  private JsonNode putJson(String path, String token, String body, int expectedStatus)
      throws Exception {
    String response = mockMvc.perform(put(path).header("Authorization", "Bearer " + token)
            .contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().is(expectedStatus)).andReturn().getResponse().getContentAsString();
    return response.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(response);
  }
}
