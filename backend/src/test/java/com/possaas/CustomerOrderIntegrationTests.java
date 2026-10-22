package com.possaas;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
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
class CustomerOrderIntegrationTests {

  @Autowired private MockMvc mockMvc;
  @Autowired private ObjectMapper objectMapper;

  @Test
  void createsOrderForAPartThatIsNotInTheCatalogYet() throws Exception {
    Fixture fixture = setUp("owner-orders-create@example.com");
    String expectedDate = LocalDate.now().plusDays(5).toString();

    JsonNode order = postJson(fixture.path("/customer-orders"), fixture.token, """
        {
          "customerId":"%s",
          "items":[
            {"partNumberRaw":"1K0-615-301 AA","brand":"TRW","name":"Disk tormoznoy","quantity":2,"price":300000,"purchasePrice":220000}
          ],
          "prepaidAmount":200000,
          "expectedDate":"%s",
          "note":"Klient kutmoqda"
        }
        """.formatted(fixture.customerId, expectedDate), 201);

    assertThat(order.get("status").asText()).isEqualTo("NEW");
    assertThat(order.get("totalAmount").decimalValue()).isEqualByComparingTo("600000.00");
    assertThat(order.get("prepaidAmount").decimalValue()).isEqualByComparingTo("200000.00");
    assertThat(order.get("remainingAmount").decimalValue()).isEqualByComparingTo("400000.00");
    assertThat(order.get("expectedDate").asText()).isEqualTo(expectedDate);
    assertThat(order.get("saleId").isNull()).isTrue();
    assertThat(order.get("customerName").asText()).isEqualTo("Ali Valiyev");
    JsonNode item = order.get("items").get(0);
    assertThat(item.get("productId").isNull()).isTrue();
    assertThat(item.get("partNumberRaw").asText()).isEqualTo("1K0-615-301 AA");
    assertThat(item.get("purchasePrice").decimalValue()).isEqualByComparingTo("220000.00");

    // предоплата больше суммы заказа не принимается
    postJson(fixture.path("/customer-orders"), fixture.token, """
        {
          "customerId":"%s",
          "items":[{"partNumberRaw":"XX-1","name":"Detal","quantity":1,"price":1000}],
          "prepaidAmount":5000
        }
        """.formatted(fixture.customerId), 409);

    // карточка и список
    String orderId = order.get("id").asText();
    JsonNode card = getJson(fixture.path("/customer-orders/" + orderId), fixture.token, 200);
    assertThat(card.get("id").asText()).isEqualTo(orderId);

    JsonNode all = getJson(fixture.path("/customer-orders/page"), fixture.token, 200);
    assertThat(all.get("total").asLong()).isEqualTo(1);
    JsonNode byStatus = getJson(fixture.path("/customer-orders/page?status=NEW"), fixture.token, 200);
    assertThat(byStatus.get("total").asLong()).isEqualTo(1);
    JsonNode byOtherStatus = getJson(fixture.path("/customer-orders/page?status=ISSUED"), fixture.token, 200);
    assertThat(byOtherStatus.get("total").asLong()).isZero();
    JsonNode byCustomer = getJson(
        fixture.path("/customer-orders/page?customerId=" + fixture.customerId), fixture.token, 200);
    assertThat(byCustomer.get("total").asLong()).isEqualTo(1);
    JsonNode byOtherCustomer = getJson(
        fixture.path("/customer-orders/page?customerId=" + java.util.UUID.randomUUID()), fixture.token, 200);
    assertThat(byOtherCustomer.get("total").asLong()).isZero();
  }

  @Test
  void statusTransitionsFollowTheOrderLifecycle() throws Exception {
    Fixture fixture = setUp("owner-orders-status@example.com");
    String orderId = createOrder(fixture, fixture.padId, 1, "65000");

    // через голову перепрыгивать нельзя
    patchJson(fixture.path("/customer-orders/" + orderId + "/status"), fixture.token,
        """
        {"status":"ARRIVED"}
        """, 409);

    assertThat(patchStatus(fixture, orderId, "ORDERED").get("status").asText()).isEqualTo("ORDERED");
    patchJson(fixture.path("/customer-orders/" + orderId + "/status"), fixture.token,
        """
        {"status":"NEW"}
        """, 409);
    assertThat(patchStatus(fixture, orderId, "ARRIVED").get("status").asText()).isEqualTo("ARRIVED");

    // отмена возможна из любого статуса, кроме выданного
    assertThat(patchStatus(fixture, orderId, "CANCELLED").get("status").asText()).isEqualTo("CANCELLED");
    patchJson(fixture.path("/customer-orders/" + orderId + "/status"), fixture.token,
        """
        {"status":"ORDERED"}
        """, 409);
  }

  @Test
  void issueCreatesASaleAndTakesTheStock() throws Exception {
    Fixture fixture = setUp("owner-orders-issue@example.com");
    String orderId = createOrder(fixture, fixture.padId, 2, "65000");

    // выдать можно только пришедший заказ
    postJson(fixture.path("/customer-orders/" + orderId + "/issue"), fixture.token, null, 409);

    patchStatus(fixture, orderId, "ORDERED");
    patchStatus(fixture, orderId, "ARRIVED");

    JsonNode issued = postJson(fixture.path("/customer-orders/" + orderId + "/issue"), fixture.token, null, 200);
    assertThat(issued.get("status").asText()).isEqualTo("ISSUED");
    assertThat(issued.get("saleId").isNull()).isFalse();
    assertThat(quantityOf(fixture, fixture.padId)).isEqualByComparingTo("8.000");

    JsonNode sale = findSale(fixture, issued.get("saleId").asText());
    assertThat(sale.get("total").decimalValue()).isEqualByComparingTo("130000.00");
    assertThat(sale.get("paymentMethod").asText()).isEqualTo("CASH");
    assertThat(sale.get("items").get(0).get("quantity").decimalValue()).isEqualByComparingTo("2.000");

    // повторная выдача уже невозможна
    postJson(fixture.path("/customer-orders/" + orderId + "/issue"), fixture.token, null, 409);
  }

  @Test
  void issueSellsAtTheAgreedOrderPriceEvenAfterTheCatalogPriceChanges() throws Exception {
    Fixture fixture = setUp("owner-orders-agreed-price@example.com");
    // договорились о 60 000 за штуку при каталожных 65 000
    String orderId = createOrder(fixture, fixture.padId, 2, "60000");
    JsonNode order = getJson(fixture.path("/customer-orders/" + orderId), fixture.token, 200);
    assertThat(order.get("totalAmount").decimalValue()).isEqualByComparingTo("120000.00");

    // после заказа прайс в каталоге вырос
    putJson(fixture.path("/products/" + fixture.padId), fixture.token, """
        {
          "barcode":"4780000006666",
          "name":"Kolodka",
          "productType":"PIECE",
          "unit":"PCS",
          "purchasePrice":40000,
          "salePrice":90000,
          "brand":"Ferodo",
          "partNumber":"96FD-2001 AB"
        }
        """, 200);

    patchStatus(fixture, orderId, "ORDERED");
    patchStatus(fixture, orderId, "ARRIVED");
    JsonNode issued = postJson(fixture.path("/customer-orders/" + orderId + "/issue"), fixture.token, null, 200);

    JsonNode sale = findSale(fixture, issued.get("saleId").asText());
    assertThat(sale.get("total").decimalValue()).isEqualByComparingTo("120000.00");
    assertThat(sale.get("total").decimalValue())
        .isEqualByComparingTo(order.get("totalAmount").decimalValue());
    assertThat(sale.get("items").get(0).get("salePrice").decimalValue()).isEqualByComparingTo("60000.00");
    // себестоимость и прибыль по-прежнему от закупочной цены товара
    assertThat(sale.get("costTotal").decimalValue()).isEqualByComparingTo("80000.00");
    assertThat(sale.get("profit").decimalValue()).isEqualByComparingTo("40000.00");
  }

  @Test
  void issueFailsWhenAnItemIsNotInTheCatalog() throws Exception {
    Fixture fixture = setUp("owner-orders-issue-missing@example.com");
    JsonNode order = postJson(fixture.path("/customer-orders"), fixture.token, """
        {
          "customerId":"%s",
          "items":[{"partNumberRaw":"NEW-PART-1","name":"Hali yoq detal","quantity":1,"price":50000}]
        }
        """.formatted(fixture.customerId), 201);
    String orderId = order.get("id").asText();

    patchStatus(fixture, orderId, "ORDERED");
    patchStatus(fixture, orderId, "ARRIVED");
    postJson(fixture.path("/customer-orders/" + orderId + "/issue"), fixture.token, null, 409);

    assertThat(getJson(fixture.path("/customer-orders/" + orderId), fixture.token, 200)
        .get("status").asText()).isEqualTo("ARRIVED");
  }

  private String createOrder(Fixture fixture, String productId, int quantity, String price) throws Exception {
    JsonNode order = postJson(fixture.path("/customer-orders"), fixture.token, """
        {
          "customerId":"%s",
          "items":[{"productId":"%s","quantity":%d,"price":%s}]
        }
        """.formatted(fixture.customerId, productId, quantity, price), 201);
    return order.get("id").asText();
  }

  private JsonNode patchStatus(Fixture fixture, String orderId, String status) throws Exception {
    return patchJson(fixture.path("/customer-orders/" + orderId + "/status"), fixture.token,
        """
        {"status":"%s"}
        """.formatted(status), 200);
  }

  private Fixture setUp(String email) throws Exception {
    JsonNode auth = postJson("/api/auth/register-account", null, """
        {
          "accountName":"Orders Demo",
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
          "barcode":"4780000006666",
          "name":"Kolodka",
          "productType":"PIECE",
          "unit":"PCS",
          "purchasePrice":40000,
          "salePrice":65000,
          "brand":"Ferodo",
          "partNumber":"96FD-2001 AB"
        }
        """, 201);
    fixture.padId = pad.get("id").asText();
    putJson(fixture.path("/inventory/" + fixture.padId), fixture.token, """
        {"quantity":10,"reason":"Initial stock"}
        """, 200);

    JsonNode customer = postJson(fixture.path("/customers"), fixture.token, """
        {"fullName":"Ali Valiyev","phone":"90 777 88 99","smsConsent":false}
        """, 201);
    fixture.customerId = customer.get("id").asText();
    return fixture;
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
    private String customerId;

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

  private JsonNode patchJson(String path, String token, String body, int expectedStatus) throws Exception {
    String response = mockMvc.perform(patch(path).header("Authorization", "Bearer " + token)
            .contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().is(expectedStatus)).andReturn().getResponse().getContentAsString();
    return response.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(response);
  }

  private JsonNode putJson(String path, String token, String body, int expectedStatus) throws Exception {
    String response = mockMvc.perform(put(path).header("Authorization", "Bearer " + token)
            .contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().is(expectedStatus)).andReturn().getResponse().getContentAsString();
    return objectMapper.readTree(response);
  }
}
