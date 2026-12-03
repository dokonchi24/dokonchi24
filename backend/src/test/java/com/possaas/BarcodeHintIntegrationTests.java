package com.possaas;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/** Подсказка названия по штрихкоду из общей базы магазинов. */
@ActiveProfiles("test")
@AutoConfigureMockMvc
@SpringBootTest
class BarcodeHintIntegrationTests {

  private static final String BARCODE = "4780069009001";

  @Autowired private MockMvc mockMvc;
  @Autowired private ObjectMapper objectMapper;

  @Test
  void suggestsNameFromAnotherStoreWithoutLeakingItsPrices() throws Exception {
    Shop seller = register("hint-seller@example.com", "Hint sotuvchi");
    postJson(seller.base + "/products", seller.token, """
        {"barcode":"%s","name":"0,3 l Coca-Cola","productType":"PIECE","unit":"PCS",
         "purchasePrice":4100,"salePrice":6000}
        """.formatted(BARCODE), 201);

    // другой магазин другого аккаунта сканирует тот же код
    Shop buyer = register("hint-buyer@example.com", "Hint xaridor");
    JsonNode hint = getJson(buyer.base + "/products/barcode-hint?barcode=" + BARCODE, buyer.token, 200);

    assertThat(hint.get("name").asText()).isEqualTo("0,3 l Coca-Cola");
    assertThat(hint.get("storeCount").asLong()).isEqualTo(1);

    // в ответе не должно быть ничего, кроме названия и числа магазинов
    assertThat(hint.fieldNames()).toIterable().containsExactlyInAnyOrder("name", "storeCount");
    String raw = hint.toString();
    assertThat(raw).doesNotContain("6000").doesNotContain("4100");
  }

  @Test
  void staysEmptyForUnknownCodeAndForOwnProduct() throws Exception {
    Shop shop = register("hint-own@example.com", "Hint o'zi");

    // кода никто не знает
    JsonNode unknown = getJson(shop.base + "/products/barcode-hint?barcode=4780000000777", shop.token, 200);
    assertThat(unknown.get("name").isNull()).isTrue();
    assertThat(unknown.get("storeCount").asLong()).isZero();

    // свой собственный товар подсказкой не считаем
    postJson(shop.base + "/products", shop.token, """
        {"barcode":"4780000000888","name":"Non","productType":"PIECE","unit":"PCS",
         "purchasePrice":2000,"salePrice":3000}
        """, 201);
    JsonNode own = getJson(shop.base + "/products/barcode-hint?barcode=4780000000888", shop.token, 200);
    assertThat(own.get("name").isNull()).isTrue();
  }

  @Test
  void cashierMayReadNavStateAndHint() throws Exception {
    Shop shop = register("hint-cashier-owner@example.com", "Hint smena");
    postJson("/api/accounts/" + shop.accountId + "/members", shop.token, """
        {"name":"Kassir","email":"hint-cashier@example.com","password":"change-me-12345",
         "role":"CASHIER","storeId":"%s"}
        """.formatted(shop.storeId), 201);
    String cashierToken = login("hint-cashier@example.com", "change-me-12345");

    getJson(shop.base + "/nav-state", cashierToken, 200);
    getJson(shop.base + "/products/barcode-hint?barcode=" + BARCODE, cashierToken, 200);
  }

  @Test
  void navStateReportsWhatTheStoreAlreadyHas() throws Exception {
    Shop shop = register("hint-nav@example.com", "Hint navigatsiya");

    JsonNode fresh = getJson(shop.base + "/nav-state", shop.token, 200);
    assertThat(fresh.get("products").asLong()).isZero();
    assertThat(fresh.get("sales").asLong()).isZero();
    assertThat(fresh.get("storefrontPublished").asBoolean()).isFalse();
    assertThat(fresh.get("members").asLong()).isEqualTo(1);

    JsonNode product = postJson(shop.base + "/products", shop.token, """
        {"barcode":"4780000000999","name":"Suv 1,5 l","productType":"PIECE","unit":"PCS",
         "purchasePrice":2000,"salePrice":3500}
        """, 201);
    putJson(shop.base + "/inventory/" + product.get("id").asText(), shop.token, """
        {"quantity":10,"reason":"Initial stock"}
        """, 200);
    postJson(shop.base + "/sales", shop.token, """
        {"paymentMethod":"CASH","items":[{"productId":"%s","quantity":1}]}
        """.formatted(product.get("id").asText()), 201);

    JsonNode after = getJson(shop.base + "/nav-state", shop.token, 200);
    assertThat(after.get("products").asLong()).isEqualTo(1);
    assertThat(after.get("sales").asLong()).isEqualTo(1);
  }

  private record Shop(String token, String accountId, String storeId, String base) {}

  private Shop register(String email, String storeName) throws Exception {
    JsonNode auth = postJson("/api/auth/register-account", null, """
        {"accountName":"Hint","storeName":"%s","timezone":"Asia/Tashkent","ownerName":"Owner",
         "email":"%s","password":"change-me-12345"}
        """.formatted(storeName, email), 201);
    String accountId = auth.get("accountId").asText();
    String storeId = auth.get("storeId").asText();
    return new Shop(auth.get("token").asText(), accountId, storeId,
        "/api/accounts/" + accountId + "/stores/" + storeId);
  }

  private String login(String email, String password) throws Exception {
    JsonNode auth = postJson("/api/auth/login", null, """
        {"email":"%s","password":"%s"}
        """.formatted(email, password), 200);
    return auth.get("token").asText();
  }

  private JsonNode getJson(String path, String token, int expected) throws Exception {
    String body = mockMvc.perform(get(path).header("Authorization", "Bearer " + token))
        .andExpect(status().is(expected)).andReturn().getResponse().getContentAsString();
    return body.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(body);
  }

  private JsonNode postJson(String path, String token, String body, int expected) throws Exception {
    var request = post(path).contentType(MediaType.APPLICATION_JSON).content(body);
    if (token != null) request.header("Authorization", "Bearer " + token);
    String response = mockMvc.perform(request).andExpect(status().is(expected))
        .andReturn().getResponse().getContentAsString();
    return response.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(response);
  }

  private JsonNode putJson(String path, String token, String body, int expected) throws Exception {
    String response = mockMvc.perform(put(path).header("Authorization", "Bearer " + token)
            .contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().is(expected)).andReturn().getResponse().getContentAsString();
    return response.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(response);
  }
}
