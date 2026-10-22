package com.possaas;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@ActiveProfiles("test")
@AutoConfigureMockMvc
@SpringBootTest
class PartialReturnIntegrationTests {

  @Autowired private MockMvc mockMvc;
  @Autowired private ObjectMapper objectMapper;

  @Test
  void partialReturnRestocksItemsAndFinallyClosesTheSale() throws Exception {
    Fixture fixture = setUp("owner-partial-return@example.com");

    JsonNode sale = postJson(fixture.path("/sales"), fixture.token, """
        {
          "paymentMethod":"CASH",
          "discountTotal":0,
          "items":[
            {"productId":"%s","quantity":3},
            {"productId":"%s","quantity":2}
          ]
        }
        """.formatted(fixture.padId, fixture.filterId), 201);
    assertThat(sale.get("total").decimalValue()).isEqualByComparingTo("76000.00");
    String saleId = sale.get("id").asText();
    String padItemId = saleItemId(sale, fixture.padId);
    String filterItemId = saleItemId(sale, fixture.filterId);
    assertThat(itemOf(sale, fixture.padId).get("returnedQuantity").decimalValue())
        .isEqualByComparingTo("0.000");
    assertThat(quantityOf(fixture, fixture.padId)).isEqualByComparingTo("7.000");

    // возврат одной позиции из чека
    JsonNode partial = postJson(fixture.path("/sales/" + saleId + "/return"), fixture.token, """
        {"items":[{"saleItemId":"%s","quantity":1}],"reason":"NOT_FITTING"}
        """.formatted(padItemId), 200);
    assertThat(partial.get("status").asText()).isEqualTo("REFUND");
    assertThat(partial.get("originalSaleId").asText()).isEqualTo(saleId);
    assertThat(partial.get("returnReason").asText()).isEqualTo("NOT_FITTING");
    assertThat(partial.get("total").decimalValue()).isEqualByComparingTo("-20000.00");
    assertThat(partial.get("profit").decimalValue()).isEqualByComparingTo("-10000.00");
    assertThat(partial.get("items")).hasSize(1);
    assertThat(partial.get("items").get(0).get("quantity").decimalValue()).isEqualByComparingTo("-1.000");
    assertThat(quantityOf(fixture, fixture.padId)).isEqualByComparingTo("8.000");

    JsonNode afterPartial = findSale(fixture, saleId);
    assertThat(afterPartial.get("status").asText()).isEqualTo("PARTIALLY_RETURNED");
    assertThat(itemOf(afterPartial, fixture.padId).get("returnedQuantity").decimalValue())
        .isEqualByComparingTo("1.000");

    // вернуть больше, чем осталось невозвращённым, нельзя
    postJson(fixture.path("/sales/" + saleId + "/return"), fixture.token, """
        {"items":[{"saleItemId":"%s","quantity":3}],"reason":"DEFECT"}
        """.formatted(padItemId), 409);
    assertThat(quantityOf(fixture, fixture.padId)).isEqualByComparingTo("8.000");

    // возврат остатка закрывает чек
    JsonNode rest = postJson(fixture.path("/sales/" + saleId + "/return"), fixture.token, """
        {
          "items":[
            {"saleItemId":"%s","quantity":2},
            {"saleItemId":"%s","quantity":2}
          ],
          "reason":"DEFECT"
        }
        """.formatted(padItemId, filterItemId), 200);
    assertThat(rest.get("total").decimalValue()).isEqualByComparingTo("-56000.00");
    // вернули всё: и последний документ, и прежний REFUND гасятся вместе с чеком
    assertThat(rest.get("status").asText()).isEqualTo("RETURNED");
    assertThat(statusesOf(fixture)).doesNotContain("REFUND", "PARTIALLY_RETURNED");

    JsonNode afterFull = findSale(fixture, saleId);
    assertThat(afterFull.get("status").asText()).isEqualTo("RETURNED");
    assertThat(itemOf(afterFull, fixture.padId).get("returnedQuantity").decimalValue())
        .isEqualByComparingTo("3.000");
    assertThat(quantityOf(fixture, fixture.padId)).isEqualByComparingTo("10.000");
    assertThat(quantityOf(fixture, fixture.filterId)).isEqualByComparingTo("10.000");

    // повторный возврат по закрытому чеку невозможен
    postJson(fixture.path("/sales/" + saleId + "/return"), fixture.token, """
        {"items":[{"saleItemId":"%s","quantity":1}],"reason":"OTHER"}
        """.formatted(padItemId), 409);
  }

  @Test
  void returnWithoutBodyStillReturnsTheWholeSale() throws Exception {
    Fixture fixture = setUp("owner-full-return@example.com");

    JsonNode sale = postJson(fixture.path("/sales"), fixture.token, """
        {
          "paymentMethod":"CASH",
          "discountTotal":0,
          "items":[
            {"productId":"%s","quantity":2},
            {"productId":"%s","quantity":1}
          ]
        }
        """.formatted(fixture.padId, fixture.filterId), 201);
    String saleId = sale.get("id").asText();

    JsonNode returned = postJson(fixture.path("/sales/" + saleId + "/return"), fixture.token, null, 200);
    assertThat(returned.get("status").asText()).isEqualTo("RETURNED");
    assertThat(returned.get("originalSaleId").asText()).isEqualTo(saleId);
    assertThat(returned.get("returnReason").isNull()).isTrue();
    assertThat(returned.get("items")).hasSize(2);
    assertThat(returned.get("total").decimalValue()).isEqualByComparingTo("-48000.00");

    JsonNode afterReturn = findSale(fixture, saleId);
    assertThat(afterReturn.get("status").asText()).isEqualTo("RETURNED");
    assertThat(itemOf(afterReturn, fixture.padId).get("returnedQuantity").decimalValue())
        .isEqualByComparingTo("2.000");
    assertThat(quantityOf(fixture, fixture.padId)).isEqualByComparingTo("10.000");
    assertThat(quantityOf(fixture, fixture.filterId)).isEqualByComparingTo("10.000");
  }

  private Fixture setUp(String email) throws Exception {
    JsonNode auth = postJson("/api/auth/register-account", null, """
        {
          "accountName":"Return Demo",
          "storeName":"Parts Store",
          "timezone":"Asia/Tashkent",
          "ownerName":"Owner",
          "email":"%s",
          "password":"change-me-12345"
        }
        """.formatted(email), 201);
    Fixture fixture = new Fixture(
        auth.get("token").asText(),
        auth.get("accountId").asText(),
        auth.get("storeId").asText());

    JsonNode pad = postJson(fixture.path("/products"), fixture.token, """
        {
          "barcode":"4780000004444",
          "name":"Kolodka",
          "productType":"PIECE",
          "unit":"PCS",
          "purchasePrice":10000,
          "salePrice":20000
        }
        """, 201);
    fixture.padId = pad.get("id").asText();

    JsonNode filter = postJson(fixture.path("/products"), fixture.token, """
        {
          "barcode":"4780000005555",
          "name":"Filtr",
          "productType":"PIECE",
          "unit":"PCS",
          "purchasePrice":5000,
          "salePrice":8000
        }
        """, 201);
    fixture.filterId = filter.get("id").asText();

    putJson(fixture.path("/inventory/" + fixture.padId), fixture.token, """
        {"quantity":10,"reason":"Initial stock"}
        """, 200);
    putJson(fixture.path("/inventory/" + fixture.filterId), fixture.token, """
        {"quantity":10,"reason":"Initial stock"}
        """, 200);
    return fixture;
  }

  private JsonNode itemOf(JsonNode sale, String productId) {
    for (JsonNode item : sale.get("items")) {
      if (item.get("productId").asText().equals(productId)) {
        return item;
      }
    }
    throw new AssertionError("Sale item for product " + productId + " not found");
  }

  private String saleItemId(JsonNode sale, String productId) {
    return itemOf(sale, productId).get("id").asText();
  }

  private java.util.List<String> statusesOf(Fixture fixture) throws Exception {
    java.util.List<String> statuses = new java.util.ArrayList<>();
    for (JsonNode sale : getJson(fixture.path("/sales"), fixture.token, 200)) {
      statuses.add(sale.get("status").asText());
    }
    return statuses;
  }

  private JsonNode findSale(Fixture fixture, String saleId) throws Exception {
    for (JsonNode sale : getJson(fixture.path("/sales"), fixture.token, 200)) {
      if (sale.get("id").asText().equals(saleId)) {
        return sale;
      }
    }
    throw new AssertionError("Sale " + saleId + " not found");
  }

  private BigDecimal quantityOf(Fixture fixture, String productId) throws Exception {
    for (JsonNode row : getJson(fixture.path("/inventory"), fixture.token, 200)) {
      if (row.get("productId").asText().equals(productId)) {
        return row.get("quantity").decimalValue();
      }
    }
    throw new AssertionError("Inventory for product " + productId + " not found");
  }

  private static final class Fixture {
    private final String token;
    private final String accountId;
    private final String storeId;
    private String padId;
    private String filterId;

    private Fixture(String token, String accountId, String storeId) {
      this.token = token;
      this.accountId = accountId;
      this.storeId = storeId;
    }

    private String path(String suffix) {
      return "/api/accounts/" + accountId + "/stores/" + storeId + suffix;
    }
  }

  private JsonNode getJson(String path, String token, int expectedStatus) throws Exception {
    String response = mockMvc.perform(get(path).header("Authorization", "Bearer " + token))
        .andExpect(status().is(expectedStatus)).andReturn().getResponse().getContentAsString();
    return objectMapper.readTree(response);
  }

  private JsonNode postJson(String path, String token, String body, int expectedStatus) throws Exception {
    var request = post(path);
    if (body != null) {
      request.contentType(MediaType.APPLICATION_JSON).content(body);
    }
    if (token != null) request.header("Authorization", "Bearer " + token);
    String response = mockMvc.perform(request).andExpect(status().is(expectedStatus))
        .andReturn().getResponse().getContentAsString();
    return response.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(response);
  }

  private JsonNode putJson(String path, String token, String body, int expectedStatus) throws Exception {
    String response = mockMvc.perform(put(path).header("Authorization", "Bearer " + token)
            .contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().is(expectedStatus)).andReturn().getResponse().getContentAsString();
    return objectMapper.readTree(response);
  }
}
