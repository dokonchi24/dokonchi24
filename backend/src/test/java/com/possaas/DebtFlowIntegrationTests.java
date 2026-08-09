package com.possaas;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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
class DebtFlowIntegrationTests {

  @Autowired private MockMvc mockMvc;
  @Autowired private ObjectMapper objectMapper;

  @Test
  void createsDebtSaleAndAcceptsPartialPayments() throws Exception {
    JsonNode auth = postJson("/api/auth/register-account", null, """
        {
          "accountName":"Debt Demo",
          "storeName":"Main Store",
          "timezone":"Asia/Tashkent",
          "ownerName":"Owner",
          "email":"owner-debt@example.com",
          "password":"change-me-12345"
        }
        """, 201);
    String token = auth.get("token").asText();
    String accountId = auth.get("accountId").asText();
    String storeId = auth.get("storeId").asText();

    JsonNode product = postJson(path(accountId, storeId, "/products"), token, """
        {
          "barcode":"478000000099",
          "name":"Credit product",
          "productType":"PIECE",
          "unit":"PCS",
          "purchasePrice":4000,
          "salePrice":7000
        }
        """, 201);
    String productId = product.get("id").asText();
    putJson(path(accountId, storeId, "/inventory/" + productId), token, """
        {"quantity":10,"reason":"Initial stock"}
        """, 200);

    JsonNode customer = postJson(path(accountId, storeId, "/customers"), token, """
        {"fullName":"Ali Valiyev","phone":"90 123 45 67","smsConsent":true}
        """, 201);
    assertThat(customer.get("phone").asText()).isEqualTo("+998901234567");

    String dueDate = LocalDate.now().plusDays(7).toString();
    JsonNode sale = postJson(path(accountId, storeId, "/sales"), token, """
        {
          "paymentMethod":"CASH",
          "discountTotal":0,
          "items":[{"productId":"%s","quantity":1}],
          "customerId":"%s",
          "dueDate":"%s",
          "paidAmount":2000
        }
        """.formatted(productId, customer.get("id").asText(), dueDate), 201);
    assertThat(sale.get("total").decimalValue()).isEqualByComparingTo("7000.00");
    assertThat(sale.get("paidAmount").decimalValue()).isEqualByComparingTo("2000.00");

    JsonNode debts = getJson(path(accountId, storeId, "/debts"), token, 200);
    assertThat(debts).hasSize(1);
    JsonNode debt = debts.get(0);
    assertThat(debt.get("outstandingAmount").decimalValue()).isEqualByComparingTo("5000.00");
    assertThat(debt.get("payments")).hasSize(1);

    String debtId = debt.get("id").asText();
    JsonNode partial = postJson(path(accountId, storeId, "/debts/" + debtId + "/payments"), token, """
        {"amount":2000,"paymentMethod":"CARD"}
        """, 200);
    assertThat(partial.get("outstandingAmount").decimalValue()).isEqualByComparingTo("3000.00");

    postJson(path(accountId, storeId, "/debts/" + debtId + "/payments"), token, """
        {"amount":3001,"paymentMethod":"CASH"}
        """, 409);

    JsonNode paid = postJson(path(accountId, storeId, "/debts/" + debtId + "/payments"), token, """
        {"amount":3000,"paymentMethod":"TRANSFER"}
        """, 200);
    assertThat(paid.get("status").asText()).isEqualTo("PAID");
    assertThat(paid.get("outstandingAmount").decimalValue()).isEqualByComparingTo("0.00");

    JsonNode summary = getJson(path(accountId, storeId, "/debts/summary"), token, 200);
    assertThat(summary.get("activeCount").asLong()).isZero();
    assertThat(summary.get("totalOutstanding").decimalValue()).isEqualByComparingTo("0.00");
  }

  private String path(String accountId, String storeId, String suffix) {
    return "/api/accounts/" + accountId + "/stores/" + storeId + suffix;
  }

  private JsonNode getJson(String path, String token, int expectedStatus) throws Exception {
    String response = mockMvc.perform(get(path).header("Authorization", "Bearer " + token))
        .andExpect(status().is(expectedStatus)).andReturn().getResponse().getContentAsString();
    return objectMapper.readTree(response);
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
