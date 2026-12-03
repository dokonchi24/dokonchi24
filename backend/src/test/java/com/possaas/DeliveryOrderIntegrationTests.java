package com.possaas;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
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

/** Доставка: покупатель заказывает с витрины, магазин ведёт заказ у себя. */
@ActiveProfiles("test")
@AutoConfigureMockMvc
@SpringBootTest
class DeliveryOrderIntegrationTests {

  @Autowired private MockMvc mockMvc;
  @Autowired private ObjectMapper objectMapper;

  /** База в тестах общая, поэтому опубликованные здесь магазины снимаем с витрины за собой. */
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
  void buyerOrdersDeliveryAndShopDrivesItToTheDoor() throws Exception {
    Shop shop = openShopWithStock("delivery-owner@example.com", "Dostavka do'kon", "4780000009101", 10);

    // заказ без токена — у покупателя нет аккаунта
    JsonNode created = postJson(
        "/api/public/stores/" + shop.storeId + "/delivery-orders", null, """
        {
          "buyerName":"Aziz",
          "buyerPhone":"+998901112233",
          "fulfillment":"DELIVERY",
          "address":"Chilonzor 5, kv 12",
          "note":"Domofon ishlamaydi",
          "latitude":41.285,
          "longitude":69.204,
          "items":[{"productId":"%s","quantity":2},{"productId":"%s","quantity":1}]
        }
        """.formatted(shop.productId, shop.productId), 201);

    String orderId = created.get("orderId").asText();
    assertThat(created.get("status").asText()).isEqualTo("NEW");
    assertThat(created.get("createdAt").isNull()).isFalse();
    // одинаковые позиции сложились: 3 × 5000
    assertThat(created.get("itemsAmount").decimalValue()).isEqualByComparingTo("15000.00");
    assertThat(created.get("fulfillment").asText()).isEqualTo("DELIVERY");

    // покупатель видит свой заказ по номеру и телефону
    String trackPath = "/api/public/stores/" + shop.storeId + "/delivery-orders/" + orderId;
    String tracked = mockMvc.perform(get(trackPath).param("phone", "+998901112233"))
        .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    assertThat(objectMapper.readTree(tracked).get("status").asText()).isEqualTo("NEW");
    // по чужому телефону — не отдаём
    mockMvc.perform(get(trackPath).param("phone", "+998900000000"))
        .andExpect(status().is(404));

    // магазин видит заказ у себя
    JsonNode page = getJson(shop.base + "/delivery-orders", shop.token, 200);
    assertThat(page.get("total").asLong()).isEqualTo(1);
    assertThat(page.get("newCount").asLong()).isEqualTo(1);
    JsonNode order = page.get("items").get(0);
    assertThat(order.get("buyerName").asText()).isEqualTo("Aziz");
    assertThat(order.get("buyerPhone").asText()).isEqualTo("+998901112233");
    assertThat(order.get("address").asText()).isEqualTo("Chilonzor 5, kv 12");
    assertThat(order.get("items")).hasSize(1);
    assertThat(order.get("items").get(0).get("quantity").decimalValue()).isEqualByComparingTo("3.000");

    // путь заказа до двери
    assertThat(patchStatus(shop, orderId, "ACCEPTED", 200).get("status").asText()).isEqualTo("ACCEPTED");
    assertThat(patchStatus(shop, orderId, "DELIVERING", 200).get("status").asText()).isEqualTo("DELIVERING");
    assertThat(patchStatus(shop, orderId, "DELIVERED", 200).get("status").asText()).isEqualTo("DELIVERED");

    // доставленный заказ уже не отменить
    patchStatus(shop, orderId, "CANCELLED", 409);

    // и в активных его больше нет
    assertThat(getJson(shop.base + "/delivery-orders?status=ACTIVE", shop.token, 200)
        .get("total").asLong()).isEqualTo(0);
  }

  @Test
  void orderIsRejectedWhenStoreIsHiddenOrStockIsNotEnough() throws Exception {
    Shop shop = openShopWithStock("delivery-guard@example.com", "Guard do'kon", "4780000009102", 1);

    // просят больше, чем есть на остатке
    postJson("/api/public/stores/" + shop.storeId + "/delivery-orders", null, """
        {"buyerName":"Aziz","buyerPhone":"+998901112244","fulfillment":"DELIVERY",
         "address":"Yunusobod 1","items":[{"productId":"%s","quantity":5}]}
        """.formatted(shop.productId), 409);

    // владелец снял магазин с публикации — заказы больше не принимаются
    putJson(shop.base + "/storefront", shop.token, """
        {"publicVisible":false,"temporarilyClosed":false}
        """, 200);
    postJson("/api/public/stores/" + shop.storeId + "/delivery-orders", null, """
        {"buyerName":"Aziz","buyerPhone":"+998901112244","fulfillment":"DELIVERY",
         "address":"Yunusobod 1","items":[{"productId":"%s","quantity":1}]}
        """.formatted(shop.productId), 404);
  }

  private record Shop(String token, String accountId, String storeId, String productId, String base) {}

  private Shop openShopWithStock(String email, String storeName, String barcode, int quantity)
      throws Exception {
    JsonNode auth = postJson("/api/auth/register-account", null, """
        {
          "accountName":"Dostavka",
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
        {"barcode":"%s","name":"Non 1kg","productType":"PIECE","unit":"PCS",
         "purchasePrice":3000,"salePrice":5000}
        """.formatted(barcode), 201);
    String productId = product.get("id").asText();
    putJson(base + "/inventory/" + productId, token, """
        {"quantity":%d,"reason":"Initial stock"}
        """.formatted(quantity), 200);

    putJson(base + "/storefront", token, """
        {"phone":"+998901234567","opensAt":"09:00:00","closesAt":"21:00:00",
         "temporarilyClosed":false,"publicVisible":true}
        """, 200);

    Shop shop = new Shop(token, accountId, storeId, productId, base);
    opened.add(shop);
    return shop;
  }

  private JsonNode patchStatus(Shop shop, String orderId, String status, int expectedStatus)
      throws Exception {
    String response = mockMvc.perform(
            patch(shop.base + "/delivery-orders/" + orderId + "/status")
                .header("Authorization", "Bearer " + shop.token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"" + status + "\"}"))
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
    if (token != null) request.header("Authorization", "Bearer " + token);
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
