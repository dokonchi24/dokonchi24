package com.possaas.assistant;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;

public record AssistantChatRequest(
    @NotBlank
    @Size(max = 1000)
    String message,
    @Size(max = 8)
    List<@Valid AssistantHistoryMessage> history,
    @Pattern(regexp = "uz|ru|en")
    String language,
    @Min(30)
    @Max(365)
    Integer analysisDays,
    @Min(1)
    @Max(90)
    Integer coverageDays,
    @DecimalMin("0")
    @Digits(integer = 14, fraction = 2)
    BigDecimal budget,
    Boolean detailed
) {

  public int safeAnalysisDays() {
    return analysisDays == null ? 30 : analysisDays;
  }

  public int safeCoverageDays() {
    return coverageDays == null ? 7 : coverageDays;
  }

  public List<AssistantHistoryMessage> safeHistory() {
    return history == null ? List.of() : history;
  }
}

