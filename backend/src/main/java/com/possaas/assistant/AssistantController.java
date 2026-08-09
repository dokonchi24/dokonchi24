package com.possaas.assistant;

import com.possaas.auth.AuthPrincipal;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/accounts/{accountId}/stores/{storeId}/assistant")
public class AssistantController {

  private final AssistantService assistantService;

  public AssistantController(AssistantService assistantService) {
    this.assistantService = assistantService;
  }

  @GetMapping("/status")
  public AiUsageStatusResponse status(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId) {
    return assistantService.status(accountId, storeId);
  }

  @PostMapping("/chat")
  public AssistantChatResponse chat(
      @PathVariable UUID accountId,
      @PathVariable UUID storeId,
      @AuthenticationPrincipal AuthPrincipal principal,
      @Valid @RequestBody AssistantChatRequest request) {
    return assistantService.chat(accountId, storeId, principal.userId(), request);
  }
}

