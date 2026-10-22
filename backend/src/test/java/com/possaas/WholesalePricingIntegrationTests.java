package com.possaas;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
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
class WholesalePricingIntegrationTests {

  @Autowired private MockMvc mockMvc;
  @Autowired private ObjectMapper objectMapper;

  @Test
  void wholesaleTierUsesWholesalePriceAndFallsBackToRetail() throws Exception {
    Fixture fixture = setUp("owner-wholesale@example.com");

    JsonNode retail = postJson(fixture.path("/sales"), fixture.token, """
        {
          "paymentMethod":"CASH",
          "discountTotal":0,
          "items":[{"productId":"%s","quantity":1}]
        }
        """.formatted(fixture.padId), 201);
    assertThat(retail.get("total").decimalValue()).isEqualByComparingTo("65000.00");
    assertThat(retail.get("profit").decimalValue()).isEqualByComparingTo("25000.00");
    assertThat(retail.get("items").get(0).get("salePrice").decimalValue()).isEqualByComparingTo("65000.00");

    JsonNode wholesale = postJson(fixture.path("/sales"), fixture.token, """
        {
          "paymentMethod":"CASH",
          "discountTotal":0,
          "items":[{"productId":"%s","quantity":1}],
          "priceTier":"WHOLESALE"
        }
        """.formatted(fixture.padId), 201);
    assertThat(wholesale.get("total").decimalValue()).isEqualByComparingTo("55000.00");
    assertThat(wholesale.get("profit").decimalValue()).isEqualByComparingTo("15000.00");
    assertThat(wholesale.get("items").get(0).get("salePrice").decimalValue()).isEqualByComparingTo("55000.00");

    // явный RETAIL и отсутствие тарифа дают один и тот же результат
    JsonNode explicitRetail = postJson(fixture.path("/sales"), fixture.token, """
        {
          "paymentMethod":"CASH",
          "discountTotal":0,
          "items":[{"productId":"%s","quantity":1}],
          "priceTier":"RETAIL"
        }
        """.formatted(fixture.padId), 201);
    assertThat(explicitRetail.get("total").decimalValue()).isEqualByComparingTo("65000.00");

    // у товара без опт-цены WHOLESALE падает обратно на розничную
    JsonNode fallback = postJson(fixture.path("/sales"), fixture.token, """
        {
          "paymentMethod":"CASH",
          "discountTotal":0,
          "items":[{"productId":"%s","quantity":2}],
          "priceTier":"WHOLESALE"
        }
        """.formatted(fixture.filterId), 201);
    assertThat(fallback.get("total").decimalValue()).isEqualByComparingTo("40000.00");
    assertThat(fallback.get("profit").decimalValue()).isEqualByComparingTo("20000.00");
    assertThat(fallback.get("items").get(0).get("salePrice").decimalValue()).isEqualByComparingTo("20000.00");
  }

  @Test
  void creditLimitBlocksSalesBeyondTheLimit() throws Exception {
    Fixture fixture = setUp("owner-credit-limit@example.com");
    String dueDate = LocalDate.now().plusDays(14).toString();

    JsonNode service = postJson(fixture.path("/customers"), fixture.token, """
        {
          "fullName":"SТО Avto",
          "phone":"90 111 22 33",
          "smsConsent":false,
          "wholesale":true,
          "creditLimit":100000
        }
        """, 201);
    assertThat(service.get("wholesale").asBoolean()).isTrue();
    assertThat(service.get("creditLimit").decimalValue()).isEqualByComparingTo("100000.00");
    String serviceId = service.get("id").asText();

    // 65 000 из 100 000 — в пределах лимита
    postJson(fixture.path("/sales"), fixture.token, creditSale(fixture.padId, 1, serviceId, dueDate), 201);

    // ещё 65 000 сверху — 130 000 > 100 000
    postJson(fixture.path("/sales"), fixture.token, creditSale(fixture.padId, 1, serviceId, dueDate), 409);

    // 20 000 сверху — 85 000, всё ещё в пределах лимита
    postJson(fixture.path("/sales"), fixture.token, creditSale(fixture.filterId, 1, serviceId, dueDate), 201);

    // клиент без лимита долга проверкой не ограничен
    JsonNode noLimit = postJson(fixture.path("/customers"), fixture.token, """
        {"fullName":"Oddiy mijoz","phone":"90 444 55 66","smsConsent":false}
        """, 201);
    assertThat(noLimit.get("wholesale").asBoolean()).isFalse();
    assertThat(noLimit.get("creditLimit").isNull()).isTrue();
    postJson(fixture.path("/sales"), fixture.token,
        creditSale(fixture.padId, 5, noLimit.get("id").asText(), dueDate), 201);
  }

  private String creditSale(String productId, int quantity, String customerId, String dueDate) {
    return """
        {
          "paymentMethod":"CREDIT",
          "discountTotal":0,
          "items":[{"productId":"%s","quantity":%d}],
          "customerId":"%s",
          "dueDate":"%s"
        }
        """.formatted(productId, quantity, customerId, dueDate);
  }

  private Fixture setUp(String email) throws Exception {
    JsonNode auth = postJson("/api/auth/register-account", null, """
        {
          "accountName":"Wholesale Demo",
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
          "barcode":"4780000002222",
          "name":"Kolodka Ferodo",
          "productType":"PIECE",
          "unit":"PCS",
          "purchasePrice":40000,
          "salePrice":65000,
          "wholesalePrice":55000,
          "brand":"Ferodo",
          "partNumber":"96FD-2001 AB"
        }
        """, 201);
    fixture.padId = pad.get("id").asText();
    assertThat(pad.get("wholesalePrice").decimalValue()).isEqualByComparingTo("55000.00");

    JsonNode filter = postJson(fixture.path("/products"), fixture.token, """
        {
          "barcode":"4780000003333",
          "name":"Filtr moy",
          "productType":"PIECE",
          "unit":"PCS",
          "purchasePrice":10000,
          "salePrice":20000,
          "brand":"Mann"
        }
        """, 201);
    fixture.filterId = filter.get("id").asText();
    assertThat(filter.get("wholesalePrice").isNull()).isTrue();

    putJson(fixture.path("/inventory/" + fixture.padId), fixture.token, """
        {"quantity":100,"reason":"Initial stock"}
        """, 200);
    putJson(fixture.path("/inventory/" + fixture.filterId), fixture.token, """
        {"quantity":100,"reason":"Initial stock"}
        """, 200);
    return fixture;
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
    return objectMapper.readTree(response);
  }
}
