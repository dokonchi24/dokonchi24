package com.possaas;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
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
class AutoPartsSearchIntegrationTests {

  @Autowired private MockMvc mockMvc;
  @Autowired private ObjectMapper objectMapper;

  @Test
  void findsPartByAnyArticleFormatAndByCrossNumber() throws Exception {
    Fixture fixture = setUp("owner-parts-search@example.com");

    // один и тот же артикул, введённый тремя разными способами
    for (String query : List.of("96FD-2001 AB", "96fd2001ab", "96FD 2001AB")) {
      JsonNode results = getJson(
          fixture.path("/inventory/parts-search?query=" + encode(query)), fixture.token, 200);
      assertThat(results).describedAs("query=%s", query).isNotEmpty();
      JsonNode first = results.get(0);
      assertThat(first.get("productId").asText()).isEqualTo(fixture.padId);
      assertThat(first.get("matchType").asText()).isEqualTo("EXACT_PART_NUMBER");
      assertThat(first.get("matchedNumber").asText()).isEqualTo("96FD-2001 AB");
      assertThat(first.get("quantity").decimalValue()).isEqualByComparingTo("7.000");
      assertThat(first.get("shelf").asText()).isEqualTo("A-12");
      assertThat(toList(first.get("crossNumbers"))).contains("BP-9988");
    }

    // поиск по кросс-номеру находит деталь как аналог
    JsonNode byCross = getJson(
        fixture.path("/inventory/parts-search?query=" + encode("bp 9988")), fixture.token, 200);
    assertThat(byCross).hasSize(1);
    assertThat(byCross.get(0).get("productId").asText()).isEqualTo(fixture.padId);
    assertThat(byCross.get(0).get("matchType").asText()).isEqualTo("CROSS_NUMBER");
    assertThat(byCross.get(0).get("matchedNumber").asText()).isEqualTo("BP-9988");

    // штрихкод и свободный текст остаются рабочими путями поиска
    JsonNode byBarcode = getJson(
        fixture.path("/inventory/parts-search?query=4780000001111"), fixture.token, 200);
    assertThat(byBarcode).hasSize(1);
    assertThat(byBarcode.get(0).get("matchType").asText()).isEqualTo("BARCODE");

    JsonNode byText = getJson(
        fixture.path("/inventory/parts-search?query=" + encode("Nexia")), fixture.token, 200);
    assertThat(byText).isNotEmpty();
    assertThat(byText.get(0).get("matchType").asText()).isEqualTo("TEXT");
    assertThat(byText.get(0).get("matchedNumber").isNull()).isTrue();
  }

  @Test
  void analogsReturnPartsSharingNumberAndExcludeTheProductItself() throws Exception {
    Fixture fixture = setUp("owner-parts-analogs@example.com");

    JsonNode analogs = getJson(
        fixture.path("/inventory/analogs?productId=" + fixture.padId), fixture.token, 200);
    assertThat(analogs).hasSize(1);
    assertThat(analogs.get(0).get("productId").asText()).isEqualTo(fixture.analogId);
    assertThat(analogs.get(0).get("name").asText()).isEqualTo("Kolodka Nexia analog");
    assertThat(analogs.get(0).get("quantity").decimalValue()).isEqualByComparingTo("3.000");
    assertThat(analogs.get(0).get("salePrice").decimalValue()).isEqualByComparingTo("52000.00");

    // обратная сторона связи: у аналога исходная деталь тоже в аналогах
    JsonNode reverse = getJson(
        fixture.path("/inventory/analogs?productId=" + fixture.analogId), fixture.token, 200);
    assertThat(reverse).hasSize(1);
    assertThat(reverse.get(0).get("productId").asText()).isEqualTo(fixture.padId);
  }

  private Fixture setUp(String email) throws Exception {
    JsonNode auth = postJson("/api/auth/register-account", null, """
        {
          "accountName":"Auto Parts Demo",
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
          "barcode":"4780000001111",
          "name":"Kolodka Ferodo",
          "productType":"PIECE",
          "unit":"PCS",
          "purchasePrice":40000,
          "salePrice":65000,
          "brand":"Ferodo",
          "partNumber":"96FD-2001 AB",
          "fitment":"Nexia 1.5 1996-2008",
          "shelf":"A-12",
          "crossNumbers":["ADG04-2001","BP-9988"]
        }
        """, 201);
    fixture.padId = pad.get("id").asText();
    assertThat(toList(pad.get("crossNumbers"))).containsExactly("ADG04-2001", "BP-9988");

    JsonNode analog = postJson(fixture.path("/products"), fixture.token, """
        {
          "name":"Kolodka Nexia analog",
          "productType":"PIECE",
          "unit":"PCS",
          "purchasePrice":30000,
          "salePrice":52000,
          "brand":"Amd",
          "partNumber":"ADG04 2001",
          "fitment":"Nexia 1.5"
        }
        """, 201);
    fixture.analogId = analog.get("id").asText();

    putJson(fixture.path("/inventory/" + fixture.padId), fixture.token, """
        {"quantity":7,"reason":"Initial stock"}
        """, 200);
    putJson(fixture.path("/inventory/" + fixture.analogId), fixture.token, """
        {"quantity":3,"reason":"Initial stock"}
        """, 200);
    return fixture;
  }

  private static final class Fixture {
    private final String token;
    private final String accountId;
    private final String storeId;
    private String padId;
    private String analogId;

    private Fixture(String token, String accountId, String storeId) {
      this.token = token;
      this.accountId = accountId;
      this.storeId = storeId;
    }

    private String path(String suffix) {
      return "/api/accounts/" + accountId + "/stores/" + storeId + suffix;
    }
  }

  private static String encode(String value) {
    return java.net.URLEncoder.encode(value, java.nio.charset.StandardCharsets.UTF_8);
  }

  private static List<String> toList(JsonNode array) {
    return java.util.stream.StreamSupport.stream(array.spliterator(), false)
        .map(JsonNode::asText)
        .toList();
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
