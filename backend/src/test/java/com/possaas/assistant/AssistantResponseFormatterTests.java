package com.possaas.assistant;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class AssistantResponseFormatterTests {

  @Test
  void removesMarkdownDecorationAndKeepsReadableStructure() {
    String answer = """
        ## Продажи сегодня

        - **Выручка:** 120 000 сум
        * `Чеков`: 3
        > Подробнее в [отчёте](https://example.com).
        """;

    assertThat(AssistantResponseFormatter.toPlainText(answer)).isEqualTo(
        "Продажи сегодня\n"
            + "\n"
            + "• Выручка: 120 000 сум\n"
            + "• Чеков: 3\n"
            + "Подробнее в отчёте.");
  }

  @Test
  void removesUnpairedAsterisksReturnedByTheModel() {
    assertThat(AssistantResponseFormatter.toPlainText("Продажи **сегодня: 0** *"))
        .isEqualTo("Продажи сегодня: 0");
  }
}
