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

/** Витрина для покупателя: без токена, и только то, что владелец сам открыл. */
@ActiveProfiles("test")
@AutoConfigureMockMvc
@SpringBootTest
class PublicStorefrontIntegrationTests {

  @Autowired private MockMvc mockMvc;
  @Autowired private ObjectMapper objectMapper;

  @Test
  void storeIsHiddenUntilTheOwnerPublishesIt() throws Exception {
    JsonNode auth = postJson("/api/auth/register-account", null, """
        {
          "accountName":"Vitrina",
          "storeName":"Markaziy do'kon",
          "timezone":"Asia/Tashkent",
          "ownerName":"Owner",
          "email":"owner-public@example.com",
          "password":"change-me-12345"
        }
        """, 201);
    String token = auth.get("token").asText();
    String accountId = auth.get("accountId").asText();
    String storeId = auth.get("storeId").asText();
    String base = "/api/accounts/" + accountId + "/stores";

    JsonNode product = postJson(base + "/" + storeId + "/products", token, """
        {"barcode":"4780000009001","name":"Non 1kg","productType":"PIECE","unit":"PCS",
         "purchasePrice":3000,"salePrice":5000}
        """, 201);
    putJson(base + "/" + storeId + "/inventory/" + product.get("id").asText(), token, """
        {"quantity":12,"reason":"Initial stock"}
        """, 200);

    // по умолчанию магазин наружу не виден — данные работающих магазинов не утекают
    assertThat(getPublic("/api/public/stores")).isEmpty();
    getPublicExpect("/api/public/stores/" + storeId, 404);
    getPublicExpect("/api/public/stores/" + storeId + "/products", 404);

    // владелец включает показ
    JsonNode published = putJson(base + "/" + storeId + "/storefront", token, """
        {"phone":"+998901234567","latitude":41.311081,"longitude":69.240562,
         "opensAt":"09:00:00","closesAt":"21:00:00","temporarilyClosed":false,"publicVisible":true}
        """, 200);
    assertThat(published.get("publicVisible").asBoolean()).isTrue();

    JsonNode stores = getPublic("/api/public/stores");
    assertThat(stores).hasSize(1);
    // в списке покупателя карточка магазина лежит рядом с расстоянием до него
    JsonNode card = stores.get(0).get("store");
    assertThat(card.get("name").asText()).isEqualTo("Markaziy do'kon");
    assertThat(card.get("engine").asText()).isEqualTo("GROCERY");
    assertThat(card.get("phone").asText()).isEqualTo("+998901234567");
    assertThat(card.get("latitude").decimalValue()).isEqualByComparingTo("41.311081");
    assertThat(card.get("openNow").isNull()).isFalse();
    // без координат покупателя расстояние неизвестно
    assertThat(stores.get(0).get("distanceKm").isNull()).isTrue();
    // способы выдачи заказа по умолчанию включены
    assertThat(stores.get(0).get("deliveryEnabled").asBoolean()).isTrue();
    assertThat(stores.get(0).get("pickupEnabled").asBoolean()).isTrue();

    // товары и остатки видны покупателю
    JsonNode goods = getPublic("/api/public/stores/" + storeId + "/products");
    assertThat(goods.get("total").asLong()).isEqualTo(1);
    JsonNode item = goods.get("items").get(0);
    assertThat(item.get("name").asText()).isEqualTo("Non 1kg");
    assertThat(item.get("salePrice").decimalValue()).isEqualByComparingTo("5000.00");
    assertThat(item.get("inStock").asBoolean()).isTrue();
    assertThat(item.get("stockLevel").asText()).isEqualTo("IN_STOCK");
    // внутреннюю кухню наружу не отдаём — включая точный остаток
    assertThat(item.has("purchasePrice")).isFalse();
    assertThat(item.has("quantity")).isFalse();

    // «ушёл на обед» закрывает магазин, не трогая часы
    putJson(base + "/" + storeId + "/storefront", token, """
        {"phone":"+998901234567","opensAt":"09:00:00","closesAt":"21:00:00",
         "temporarilyClosed":true,"publicVisible":true}
        """, 200);
    assertThat(getPublic("/api/public/stores").get(0).get("store").get("openNow").asBoolean())
        .isFalse();

    // и снятие с публикации снова прячет магазин
    putJson(base + "/" + storeId + "/storefront", token, """
        {"publicVisible":false,"temporarilyClosed":false}
        """, 200);
    assertThat(getPublic("/api/public/stores")).isEmpty();
  }

  private JsonNode getPublic(String path) throws Exception {
    String response = mockMvc.perform(get(path))
        .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    return objectMapper.readTree(response);
  }

  private void getPublicExpect(String path, int expectedStatus) throws Exception {
    mockMvc.perform(get(path)).andExpect(status().is(expectedStatus));
  }

  private JsonNode postJson(String path, String token, String body, int expectedStatus) throws Exception {
    var request = post(path).contentType(MediaType.APPLICATION_JSON).content(body);
    if (token != null) request.header("Authorization", "Bearer " + token);
    String response = mockMvc.perform(request).andExpect(status().is(expectedStatus))
        .andReturn().getResponse().getContentAsString();
    return response.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(response);
  }

  private JsonNode putJson(String path, String token, String body, int expectedStatus) throws Exception {
    String response = mockMvc.perform(put(path).header("Authorization", "Bearer " + token)
            .contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().is(expectedStatus)).andReturn().getResponse().getContentAsString();
    return response.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(response);
  }
}
