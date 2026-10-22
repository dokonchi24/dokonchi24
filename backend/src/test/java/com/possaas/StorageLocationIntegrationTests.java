package com.possaas;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.possaas.support.CountingStatementInspector;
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
class StorageLocationIntegrationTests {

  @Autowired private MockMvc mockMvc;
  @Autowired private ObjectMapper objectMapper;

  @Test
  void rejectsAddressOutsideTheRack() throws Exception {
    Fixture fixture = setUp("owner-storage-bounds@example.com");
    String rackId = createRack(fixture, "A", 3, 4);
    String productId = createProduct(fixture, "4790000001", "Kolodka", "96FD-2001 AB");

    // полка выше стеллажа
    patchJson(fixture.path("/products/" + productId + "/location"), fixture.token, """
        {"rackId":"%s","level":4,"cell":1}
        """.formatted(rackId), 400);
    // ячейка правее стеллажа
    patchJson(fixture.path("/products/" + productId + "/location"), fixture.token, """
        {"rackId":"%s","level":1,"cell":5}
        """.formatted(rackId), 400);
    // стеллаж без полки и ячейки
    patchJson(fixture.path("/products/" + productId + "/location"), fixture.token, """
        {"rackId":"%s"}
        """.formatted(rackId), 400);

    JsonNode placed = patchJson(fixture.path("/products/" + productId + "/location"), fixture.token, """
        {"rackId":"%s","level":3,"cell":2}
        """.formatted(rackId), 200);
    assertThat(placed.get("location").get("label").asText()).isEqualTo("A-3-2");

    // очистка адреса пустым телом
    JsonNode cleared = patchJson(fixture.path("/products/" + productId + "/location"), fixture.token, null, 200);
    assertThat(cleared.get("location").isNull()).isTrue();
  }

  @Test
  void refusesToShrinkARackWithOccupiedCells() throws Exception {
    Fixture fixture = setUp("owner-storage-shrink@example.com");
    String rackId = createRack(fixture, "B", 4, 4);
    String productId = createProduct(fixture, "4790000002", "Filtr", "W 914/2");
    patchJson(fixture.path("/products/" + productId + "/location"), fixture.token, """
        {"rackId":"%s","level":4,"cell":3}
        """.formatted(rackId), 200);

    // деталь лежит на 4-й полке — стеллаж до трёх полок не ужать
    String reason = putErrorReason(fixture.path("/storage-racks/" + rackId), fixture.token, """
        {"code":"B","levels":3,"cells":4}
        """, 409);
    assertThat(reason).contains("1 product(s)");

    // и до трёх ячеек тоже
    putRaw(fixture.path("/storage-racks/" + rackId), fixture.token, """
        {"code":"B","levels":4,"cells":2}
        """, 409);

    // архивировать занятый стеллаж нельзя
    String archiveReason = deleteErrorReason(fixture.path("/storage-racks/" + rackId), fixture.token, 409);
    assertThat(archiveReason).contains("still stored");

    // расширять можно всегда
    putJson(fixture.path("/storage-racks/" + rackId), fixture.token, """
        {"code":"B","levels":6,"cells":6,"name":"U okna","color":"#0f766e","sortOrder":2}
        """, 200);

    // освободили ячейку — теперь и ужимается, и архивируется
    patchJson(fixture.path("/products/" + productId + "/location"), fixture.token, null, 200);
    putJson(fixture.path("/storage-racks/" + rackId), fixture.token, """
        {"code":"B","levels":2,"cells":2}
        """, 200);
    deleteRaw(fixture.path("/storage-racks/" + rackId), fixture.token, 204);
    assertThat(getJson(fixture.path("/storage-racks"), fixture.token, 200)).isEmpty();
  }

  @Test
  void partsSearchReturnsLocationInOneQueryRegardlessOfRowCount() throws Exception {
    Fixture fixture = setUp("owner-storage-search@example.com");
    // Три разных стеллажа: на одном проверка была бы бессмысленной — наивная выборка
    // по одному стеллажу тоже уложилась бы в один запрос.
    String rackId = createRack(fixture, "C", 5, 6);
    String secondRackId = createRack(fixture, "D", 3, 3);
    String thirdRackId = createRack(fixture, "E", 2, 4);

    String one = createProduct(fixture, "4790000011", "Kolodka Ferodo perednyaya", "96FD-2001 AB");
    String two = createProduct(fixture, "4790000012", "Kolodka Ferodo zadnyaya", "96FD-2002 AB");
    String three = createProduct(fixture, "4790000013", "Kolodka Ferodo Nexia", "96FD-2003 AB");
    place(fixture, rackId, one, 5, 6);
    place(fixture, secondRackId, two, 1, 1);
    place(fixture, thirdRackId, three, 2, 3);

    CountingStatementInspector.reset();
    JsonNode single = getJson(fixture.path("/inventory/parts-search?query=perednyaya"), fixture.token, 200);
    long queriesForOneRow = CountingStatementInspector.count();

    CountingStatementInspector.reset();
    JsonNode many = getJson(fixture.path("/inventory/parts-search?query=Ferodo"), fixture.token, 200);
    long queriesForThreeRows = CountingStatementInspector.count();

    assertThat(single).hasSize(1);
    assertThat(many).hasSize(3);
    assertThat(java.util.stream.StreamSupport.stream(many.spliterator(), false)
        .map(row -> row.get("location").get("rackId").asText())
        .distinct()
        .count())
        .describedAs("выдача должна охватывать три разных стеллажа, иначе проверка запросов пустая")
        .isEqualTo(3);
    assertThat(queriesForThreeRows)
        .describedAs("одна строка — %d запросов, три — %d", queriesForOneRow, queriesForThreeRows)
        .isEqualTo(queriesForOneRow);

    JsonNode top = single.get(0);
    JsonNode location = top.get("location");
    assertThat(location.get("rackId").asText()).isEqualTo(rackId);
    assertThat(location.get("rackCode").asText()).isEqualTo("C");
    assertThat(location.get("rackLevels").asInt()).isEqualTo(5);
    assertThat(location.get("rackCells").asInt()).isEqualTo(6);
    assertThat(location.get("level").asInt()).isEqualTo(5);
    assertThat(location.get("cell").asInt()).isEqualTo(6);
    assertThat(location.get("label").asText()).isEqualTo("C-5-6");

    // адрес виден и в каталоге, и в остатках, и в карточке товара
    JsonNode catalog = getJson(fixture.path("/products/page?query=perednyaya"), fixture.token, 200);
    assertThat(catalog.get("items").get(0).get("location").get("label").asText()).isEqualTo("C-5-6");
    JsonNode inventory = getJson(fixture.path("/inventory"), fixture.token, 200);
    assertThat(findProduct(inventory, one).get("location").get("label").asText()).isEqualTo("C-5-6");
    JsonNode products = getJson(fixture.path("/products"), fixture.token, 200);
    assertThat(findProduct(products, one).get("location").get("label").asText()).isEqualTo("C-5-6");
  }

  @Test
  void productWithoutAddressReturnsNullLocation() throws Exception {
    Fixture fixture = setUp("owner-storage-empty@example.com");
    createRack(fixture, "D", 2, 2);
    createProduct(fixture, "4790000021", "Svecha", "BPR6ES");

    JsonNode results = getJson(fixture.path("/inventory/parts-search?query=BPR6ES"), fixture.token, 200);
    assertThat(results).hasSize(1);
    assertThat(results.get(0).get("location").isNull()).isTrue();
    // старое текстовое поле полки продолжает жить рядом с адресом
    assertThat(results.get(0).get("shelf").asText()).isEqualTo("A3-12");

    JsonNode catalog = getJson(fixture.path("/products/page"), fixture.token, 200);
    assertThat(catalog.get("items").get(0).get("location").isNull()).isTrue();
  }

  @Test
  void cashierCanPlaceAPartButCannotConfigureRacks() throws Exception {
    Fixture fixture = setUp("owner-storage-roles@example.com");
    String rackId = createRack(fixture, "E", 3, 3);
    String productId = createProduct(fixture, "4790000031", "Rychag", "96AB-1000");

    postJson("/api/accounts/" + fixture.accountId + "/members", fixture.token, """
        {"name":"Kassir","email":"cashier-storage@example.com","password":"change-me-12345","role":"CASHIER","storeId":"%s"}
        """.formatted(fixture.storeId), 201);
    JsonNode cashierAuth = postJson("/api/auth/login", null, """
        {"email":"cashier-storage@example.com","password":"change-me-12345"}
        """, 200);
    String cashierToken = cashierAuth.get("token").asText();

    // кассир видит схему стеллажей и назначает место прямо с кассы
    assertThat(getJson(fixture.path("/storage-racks"), cashierToken, 200)).hasSize(1);
    JsonNode placed = patchJson(fixture.path("/products/" + productId + "/location"), cashierToken, """
        {"rackId":"%s","level":2,"cell":3}
        """.formatted(rackId), 200);
    assertThat(placed.get("location").get("label").asText()).isEqualTo("E-2-3");

    // а настраивать стеллажи и редактировать товары — нет
    postJson(fixture.path("/storage-racks"), cashierToken, """
        {"code":"F","levels":2,"cells":2}
        """, 403);
    putRaw(fixture.path("/storage-racks/" + rackId), cashierToken, """
        {"code":"E","levels":5,"cells":5}
        """, 403);
    deleteRaw(fixture.path("/storage-racks/" + rackId), cashierToken, 403);
  }

  private void place(Fixture fixture, String rackId, String productId, int level, int cell) throws Exception {
    patchJson(fixture.path("/products/" + productId + "/location"), fixture.token, """
        {"rackId":"%s","level":%d,"cell":%d}
        """.formatted(rackId, level, cell), 200);
  }

  private String createRack(Fixture fixture, String code, int levels, int cells) throws Exception {
    return postJson(fixture.path("/storage-racks"), fixture.token, """
        {"code":"%s","name":"Stellazh %s","levels":%d,"cells":%d,"color":"#0f766e","sortOrder":1}
        """.formatted(code, code, levels, cells), 201).get("id").asText();
  }

  private String createProduct(Fixture fixture, String barcode, String name, String partNumber) throws Exception {
    return postJson(fixture.path("/products"), fixture.token, """
        {
          "barcode":"%s",
          "name":"%s",
          "productType":"PIECE",
          "unit":"PCS",
          "purchasePrice":10000,
          "salePrice":20000,
          "brand":"Ferodo",
          "partNumber":"%s",
          "shelf":"A3-12"
        }
        """.formatted(barcode, name, partNumber), 201).get("id").asText();
  }

  private Fixture setUp(String email) throws Exception {
    JsonNode auth = postJson("/api/auth/register-account", null, """
        {
          "accountName":"Storage Demo",
          "storeName":"Parts Store",
          "timezone":"Asia/Tashkent",
          "storeEngine":"AUTO_PARTS",
          "ownerName":"Owner",
          "email":"%s",
          "password":"change-me-12345"
        }
        """.formatted(email), 201);
    return new Fixture(
        auth.get("token").asText(),
        auth.get("accountId").asText(),
        auth.get("storeId").asText());
  }

  private record Fixture(String token, String accountId, String storeId) {
    private String path(String suffix) {
      return "/api/accounts/" + accountId + "/stores/" + storeId + suffix;
    }
  }

  private JsonNode findProduct(JsonNode items, String productId) {
    for (JsonNode item : items) {
      String id = item.has("productId") ? item.get("productId").asText() : item.get("id").asText();
      if (productId.equals(id)) {
        return item;
      }
    }
    throw new AssertionError("Product not found in response: " + productId);
  }

  private JsonNode getJson(String path, String token, int expectedStatus) throws Exception {
    String response = mockMvc.perform(get(path).header("Authorization", "Bearer " + token))
        .andExpect(status().is(expectedStatus)).andReturn().getResponse().getContentAsString();
    return response.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(response);
  }

  private JsonNode postJson(String path, String token, String body, int expectedStatus) throws Exception {
    var request = post(path).contentType(MediaType.APPLICATION_JSON).content(body);
    if (token != null) request.header("Authorization", "Bearer " + token);
    String response = mockMvc.perform(request).andExpect(status().is(expectedStatus))
        .andReturn().getResponse().getContentAsString();
    return response.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(response);
  }

  private JsonNode patchJson(String path, String token, String body, int expectedStatus) throws Exception {
    var request = patch(path).header("Authorization", "Bearer " + token);
    if (body != null) request.contentType(MediaType.APPLICATION_JSON).content(body);
    String response = mockMvc.perform(request).andExpect(status().is(expectedStatus))
        .andReturn().getResponse().getContentAsString();
    return response.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(response);
  }

  private JsonNode putJson(String path, String token, String body, int expectedStatus) throws Exception {
    return objectMapper.readTree(putRaw(path, token, body, expectedStatus));
  }

  private String putRaw(String path, String token, String body, int expectedStatus) throws Exception {
    return mockMvc.perform(put(path).header("Authorization", "Bearer " + token)
            .contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().is(expectedStatus)).andReturn().getResponse().getContentAsString();
  }

  private String putErrorReason(String path, String token, String body, int expectedStatus) throws Exception {
    return mockMvc.perform(put(path).header("Authorization", "Bearer " + token)
            .contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().is(expectedStatus)).andReturn().getResponse().getErrorMessage();
  }

  private String deleteRaw(String path, String token, int expectedStatus) throws Exception {
    return mockMvc.perform(delete(path).header("Authorization", "Bearer " + token))
        .andExpect(status().is(expectedStatus)).andReturn().getResponse().getContentAsString();
  }

  private String deleteErrorReason(String path, String token, int expectedStatus) throws Exception {
    return mockMvc.perform(delete(path).header("Authorization", "Bearer " + token))
        .andExpect(status().is(expectedStatus)).andReturn().getResponse().getErrorMessage();
  }
}
