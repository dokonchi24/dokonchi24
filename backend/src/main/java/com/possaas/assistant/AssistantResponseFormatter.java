package com.possaas.assistant;

final class AssistantResponseFormatter {

  private AssistantResponseFormatter() {}

  static String toPlainText(String value) {
    if (value == null || value.isBlank()) return "";

    return value
        .replace("\r\n", "\n")
        .replace('\r', '\n')
        .replaceAll("(?m)^[ \\t]*```[^\\n]*$", "")
        .replaceAll("(?m)^[ \\t]{0,3}#{1,6}[ \\t]*", "")
        .replaceAll("(?m)^[ \\t]*>[ \\t]?", "")
        .replaceAll("(?m)^[ \\t]*[-*+][ \\t]+", "• ")
        .replaceAll("\\[([^]\\n]+)]\\([^)]*\\)", "$1")
        .replace("**", "")
        .replace("__", "")
        .replace("`", "")
        .replace("*", "")
        .replaceAll("\\n{3,}", "\n\n")
        .trim();
  }
}
