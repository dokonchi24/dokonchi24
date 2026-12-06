package com.possaas;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneId;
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
 * Петля «покупка → чек в телефоне»: кассир сканирует код покупателя, чек уходит
 * в приложение, а слот на главной показывает одну самую важную вещь про человека.
 */
@ActiveProfiles("test")
@AutoConfigureMockMvc
@SpringBootTest
class BuyerReceiptsAndSlotIntegrationTests {

  private static final ZoneId TASHKENT = ZoneId.of("Asia/Tashkent");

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
  void scannedBuyerCodeLinksTheSaleAndTheReceiptShowsUpInTheApp() throws Exception {
    Shop shop = openShop("receipt-link@example.com", "Chek do'koni", "4780000009401", 50);
    Buyer buyer = signInBuyer("901110001", "Aziza");

    // код выдаётся при входе и печатается штрих-кодом в приложении
    assertThat(buyer.code).hasSize(12);
    assertThat(buyer.code).startsWith("99");

    // кассир сканирует код — телефон руками никто не набирает
    JsonNode linked = getJson(
        shop.base + "/customers/by-buyer-code?code=" + buyer.code, shop.token, 200);
    assertThat(linked.get("buyerCode").asText()).isEqualTo(buyer.code);
    assertThat(linked.get("customer").get("phone").asText()).isEqualTo("+998901110001");
    assertThat(linked.get("customer").get("fullName").asText()).isEqualTo("Aziza");
    assertThat(linked.get("debtOutstanding").decimalValue()).isEqualByComparingTo("0");
    // та же строка, что и в слоте покупателя: поводов ещё нет — приглашение
    assertThat(linked.get("slot").get("type").asText()).isEqualTo("INVITE");
    String customerId = linked.get("customer").get("id").asText();

    // продажа с привязанным покупателем остаётся обычной продажей, а не долгом
    JsonNode sale = sale(shop, customerId, 2);
    assertThat(sale.get("customerId").asText()).isEqualTo(customerId);
    assertThat(sale.get("paymentMethod").asText()).isEqualTo("CASH");
    assertThat(sale.get("paidAmount").decimalValue()).isEqualByComparingTo("10000.00");

    // и этот чек сразу виден в приложении покупателя
    JsonNode receipts = getJson("/api/public/buyer/receipts", buyer.token, 200);
    assertThat(receipts).hasSize(1);
    JsonNode receipt = receipts.get(0);
    assertThat(receipt.get("storeName").asText()).isEqualTo("Chek do'koni");
    assertThat(receipt.get("total").decimalValue()).isEqualByComparingTo("10000.00");
    assertThat(receipt.get("itemCount").asInt()).isEqualTo(1);
    assertThat(receipt.get("onCredit").asBoolean()).isFalse();

    // состав чека: позиции с ценами, но без закупки и прибыли магазина
    JsonNode detail = getJson(
        "/api/public/buyer/receipts/" + receipt.get("saleId").asText(), buyer.token, 200);
    assertThat(detail.get("items")).hasSize(1);
    JsonNode line = detail.get("items").get(0);
    assertThat(line.get("name").asText()).isEqualTo("Qidiruvnon 1kg");
    assertThat(line.get("quantity").decimalValue()).isEqualByComparingTo("2.000");
    assertThat(line.get("price").decimalValue()).isEqualByComparingTo("5000.00");
    assertThat(line.has("purchasePrice")).isFalse();
    assertThat(line.has("profit")).isFalse();
    assertThat(detail.has("costTotal")).isFalse();

    // продажа без покупателя в приложение не попадает
    postJson(shop.base + "/sales", shop.token, """
        {"paymentMethod":"CASH","items":[{"productId":"%s","quantity":1}]}
        """.formatted(shop.productId), 201);
    assertThat(getJson("/api/public/buyer/receipts", buyer.token, 200)).hasSize(1);
  }

  @Test
  void buyerNeverSeesSomeoneElsesReceipts() throws Exception {
    Shop shop = openShop("receipt-privacy@example.com", "Shaxsiy do'kon", "4780000009402", 50);
    Buyer mine = signInBuyer("901110002", "Aziza");
    Buyer other = signInBuyer("901110003", "Bobur");

    String myCustomer = getJson(
        shop.base + "/customers/by-buyer-code?code=" + mine.code, shop.token, 200)
        .get("customer").get("id").asText();
    String otherCustomer = getJson(
        shop.base + "/customers/by-buyer-code?code=" + other.code, shop.token, 200)
        .get("customer").get("id").asText();

    String mySale = sale(shop, myCustomer, 1).get("id").asText();
    String otherSale = sale(shop, otherCustomer, 3).get("id").asText();

    // каждый видит ровно свой чек
    JsonNode mineList = getJson("/api/public/buyer/receipts", mine.token, 200);
    assertThat(mineList).hasSize(1);
    assertThat(mineList.get(0).get("saleId").asText()).isEqualTo(mySale);

    // чужой чек не отдаётся даже по известному id
    getJson("/api/public/buyer/receipts/" + otherSale, mine.token, 404);
    getJson("/api/public/buyer/receipts/" + mySale, other.token, 404);

    // и без токена покупателя чеки не отдаются вообще
    mockMvc.perform(get("/api/public/buyer/receipts")).andExpect(status().is(401));
    mockMvc.perform(get("/api/public/buyer/receipts/" + mySale)).andExpect(status().is(401));
  }

  @Test
  void slotShowsOneCardAndFollowsThePriorityOrder() throws Exception {
    Shop shop = openShop("slot-order@example.com", "Slot do'koni", "4780000009403", 90);
    Buyer buyer = signInBuyer("901110004", "Aziza");
    String slotPath = "/api/public/stores/" + shop.storeId + "/slot?lang=ru";

    // поводов нет — приглашение, а не пустое место
    JsonNode invite = getJson(slotPath, buyer.token, 200);
    assertThat(invite.get("type").asText()).isEqualTo("INVITE");
    assertThat(invite.get("title").asText()).isEqualTo("Покажите код на кассе");
    assertThat(invite.get("href").asText()).isEqualTo("/profile");
    // показ записан: по нему витрина отмечает нажатие
    String eventId = invite.get("eventId").asText();
    mockMvc.perform(post("/api/public/stores/" + shop.storeId + "/slot/" + eventId + "/click")
            .header("Authorization", "Bearer " + buyer.token))
        .andExpect(status().is(204));

    String customerId = getJson(
        shop.base + "/customers/by-buyer-code?code=" + buyer.code, shop.token, 200)
        .get("customer").get("id").asText();

    // долг со спокойным сроком
    LocalDate today = LocalDate.now(TASHKENT);
    debtSale(shop, customerId, 4, today.plusDays(9));
    JsonNode debt = getJson(slotPath, buyer.token, 200);
    assertThat(debt.get("type").asText()).isEqualTo("DEBT");
    assertThat(debt.get("title").asText()).isEqualTo("Ваш долг");
    assertThat(debt.get("amount").decimalValue()).isEqualByComparingTo("20000.00");

    // долг со сроком завтра вытесняет спокойный
    debtSale(shop, customerId, 2, today.plusDays(1));
    JsonNode urgent = getJson(slotPath, buyer.token, 200);
    assertThat(urgent.get("type").asText()).isEqualTo("DEBT_URGENT");
    assertThat(urgent.get("title").asText()).isEqualTo("Долг · срок завтра");
    assertThat(urgent.get("amount").decimalValue()).isEqualByComparingTo("10000.00");

    // активный заказ важнее любого долга: человеку надо выйти из дома
    postJson("/api/public/stores/" + shop.storeId + "/delivery-orders", buyer.token, """
        {"buyerName":"-","buyerPhone":"-","fulfillment":"PICKUP",
         "items":[{"productId":"%s","quantity":3}]}
        """.formatted(shop.productId), 201);
    JsonNode order = getJson(slotPath, buyer.token, 200);
    assertThat(order.get("type").asText()).isEqualTo("ACTIVE_ORDER");
    assertThat(order.get("title").asText()).isEqualTo("Собираем");
    assertThat(order.get("text").asText()).isEqualTo("1 товар");
    assertThat(order.get("href").asText()).isEqualTo("/my-orders");

    // кассир видит про этого человека ту же карточку по тем же правилам
    JsonNode cashierView = getJson(
        shop.base + "/customers/by-buyer-code?code=" + buyer.code + "&lang=ru", shop.token, 200);
    assertThat(cashierView.get("slot").get("type").asText()).isEqualTo("ACTIVE_ORDER");
    assertThat(cashierView.get("debtOutstanding").decimalValue()).isEqualByComparingTo("30000.00");

    // без токена покупателя слот не отдаётся: там нет человека, про которого карточка
    mockMvc.perform(get("/api/public/stores/" + shop.storeId + "/slot"))
        .andExpect(status().is(401));
  }

  @Test
  void repeatedOpeningsCountAsOneShowWhileTheReasonHoldsOn() throws Exception {
    Shop shop = openShop("slot-shows@example.com", "Ko'rsatish do'koni", "4780000009404", 10);
    Buyer buyer = signInBuyer("901110005", "Aziza");
    String slotPath = "/api/public/stores/" + shop.storeId + "/slot?lang=ru";

    String first = getJson(slotPath, buyer.token, 200).get("eventId").asText();
    String second = getJson(slotPath, buyer.token, 200).get("eventId").asText();

    // карточка не мерцает и показ не считается заново при каждом открытии
    assertThat(second).isEqualTo(first);
  }

  @Test
  void receiptsInDebtAreMarkedForTheBuyer() throws Exception {
    Shop shop = openShop("receipt-credit@example.com", "Qarz do'koni", "4780000009405", 30);
    Buyer buyer = signInBuyer("901110006", "Aziza");
    String customerId = getJson(
        shop.base + "/customers/by-buyer-code?code=" + buyer.code, shop.token, 200)
        .get("customer").get("id").asText();

    debtSale(shop, customerId, 2, LocalDate.now(TASHKENT).plusDays(5));

    JsonNode receipt = getJson("/api/public/buyer/receipts", buyer.token, 200).get(0);
    assertThat(receipt.get("onCredit").asBoolean()).isTrue();
    assertThat(receipt.get("paymentMethod").asText()).isEqualTo("CREDIT");
    assertThat(receipt.get("total").decimalValue()).isEqualByComparingTo("10000.00");
  }

  /* ------------------------------------------------------------------ */

  private record Shop(String token, String accountId, String storeId, String productId, String base) {}

  private record Buyer(String token, String code, String phone) {}

  private JsonNode sale(Shop shop, String customerId, int quantity) throws Exception {
    return postJson(shop.base + "/sales", shop.token, """
        {"customerId":"%s","paymentMethod":"CASH","items":[{"productId":"%s","quantity":%d}]}
        """.formatted(customerId, shop.productId, quantity), 201);
  }

  private JsonNode debtSale(Shop shop, String customerId, int quantity, LocalDate dueDate)
      throws Exception {
    return postJson(shop.base + "/sales", shop.token, """
        {"customerId":"%s","paymentMethod":"CASH","dueDate":"%s","paidAmount":0,
         "items":[{"productId":"%s","quantity":%d}]}
        """.formatted(customerId, dueDate, shop.productId, quantity), 201);
  }

  private Buyer signInBuyer(String phone, String firstName) throws Exception {
    JsonNode sent = postJson("/api/public/buyer/send-code", null, """
        {"phone":"%s"}
        """.formatted(phone), 200);
    JsonNode session = postJson("/api/public/buyer/verify-code", null, """
        {"phone":"%s","code":"%s","firstName":"%s"}
        """.formatted(phone, sent.get("devCode").asText(), firstName), 200);
    return new Buyer(
        session.get("token").asText(),
        session.get("code").asText(),
        session.get("phone").asText());
  }

  private Shop openShop(String email, String storeName, String barcode, int quantity)
      throws Exception {
    JsonNode auth = postJson("/api/auth/register-account", null, """
        {"accountName":"Vitrina","storeName":"%s","timezone":"Asia/Tashkent",
         "ownerName":"Owner","email":"%s","password":"change-me-12345"}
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
    putJson(base + "/storefront", token, """
        {"phone":"+998901234567","opensAt":"00:00:00","closesAt":"23:59:00",
         "temporarilyClosed":false,"publicVisible":true,
         "latitude":41.311,"longitude":69.240,
         "deliveryEnabled":true,"pickupEnabled":true,"deliveryFee":0}
        """, 200);

    Shop shop = new Shop(token, accountId, storeId, productId, base);
    opened.add(shop);
    return shop;
  }

  private JsonNode getJson(String path, String token, int expectedStatus) throws Exception {
    String response = mockMvc.perform(get(path).header("Authorization", "Bearer " + token))
        .andExpect(status().is(expectedStatus)).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
    return response.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(response);
  }

  private JsonNode postJson(String path, String token, String body, int expectedStatus)
      throws Exception {
    var request = post(path).contentType(MediaType.APPLICATION_JSON).content(body);
    if (token != null) {
      request.header("Authorization", "Bearer " + token);
    }
    String response = mockMvc.perform(request).andExpect(status().is(expectedStatus))
        .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
    return response.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(response);
  }

  private JsonNode putJson(String path, String token, String body, int expectedStatus)
      throws Exception {
    String response = mockMvc.perform(put(path).header("Authorization", "Bearer " + token)
            .contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().is(expectedStatus)).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
    return response.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(response);
  }
}
