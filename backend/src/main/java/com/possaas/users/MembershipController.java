package com.possaas.users;

import com.possaas.auth.AuthPrincipal;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/accounts/{accountId}/members")
public class MembershipController {

  private final MembershipService membershipService;

  public MembershipController(MembershipService membershipService) {
    this.membershipService = membershipService;
  }

  @GetMapping
  public List<MemberResponse> list(@PathVariable UUID accountId) {
    return membershipService.listMembers(accountId);
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public MemberResponse create(
      @PathVariable UUID accountId,
      @Valid @RequestBody CreateMemberRequest request) {
    return membershipService.createMember(accountId, request);
  }

  @DeleteMapping("/{membershipId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void delete(
      @PathVariable UUID accountId,
      @PathVariable UUID membershipId,
      @AuthenticationPrincipal AuthPrincipal principal) {
    membershipService.deleteMember(accountId, membershipId, principal.userId());
  }
}
