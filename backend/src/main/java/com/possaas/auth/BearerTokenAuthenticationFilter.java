package com.possaas.auth;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class BearerTokenAuthenticationFilter extends OncePerRequestFilter {

  private static final Pattern ACCOUNT_PATTERN = Pattern.compile(
      "^/api/accounts/([0-9a-fA-F-]{36})(?:/.*)?$");
  private static final Pattern STORE_PATTERN = Pattern.compile(
      "^/api/accounts/[0-9a-fA-F-]{36}/stores/([0-9a-fA-F-]{36})(?:/.*)?$");

  private final AuthTokenService tokenService;

  public BearerTokenAuthenticationFilter(AuthTokenService tokenService) {
    this.tokenService = tokenService;
  }

  @Override
  protected boolean shouldNotFilter(HttpServletRequest request) {
    String path = request.getRequestURI();
    return path.startsWith("/api/auth/")
        || path.startsWith("/actuator/")
        || "OPTIONS".equalsIgnoreCase(request.getMethod());
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request,
      HttpServletResponse response,
      FilterChain filterChain) throws ServletException, IOException {
    String header = request.getHeader("Authorization");
    if (header == null || !header.startsWith("Bearer ")) {
      filterChain.doFilter(request, response);
      return;
    }

    Optional<AuthPrincipal> maybePrincipal = tokenService.parse(header.substring("Bearer ".length()).trim());
    if (maybePrincipal.isEmpty()) {
      response.sendError(HttpServletResponse.SC_UNAUTHORIZED, "Invalid token");
      return;
    }

    AuthPrincipal principal = maybePrincipal.get();
    if (!isAllowedTenantPath(principal, request.getRequestURI())) {
      response.sendError(HttpServletResponse.SC_FORBIDDEN, "Forbidden tenant scope");
      return;
    }
    if (!isAllowedStorePath(principal, request.getRequestURI())) {
      response.sendError(HttpServletResponse.SC_FORBIDDEN, "Forbidden store scope");
      return;
    }
    if (!isAllowedRole(principal, request.getMethod(), request.getRequestURI())) {
      response.sendError(HttpServletResponse.SC_FORBIDDEN, "Forbidden role scope");
      return;
    }

    String authority = principal.platformAdmin() ? "ROLE_PLATFORM_ADMIN" : "ROLE_" + principal.role().name();
    UsernamePasswordAuthenticationToken authentication = new UsernamePasswordAuthenticationToken(
        principal,
        null,
        List.of(new SimpleGrantedAuthority(authority)));
    SecurityContextHolder.getContext().setAuthentication(authentication);

    filterChain.doFilter(request, response);
  }

  private boolean isAllowedTenantPath(AuthPrincipal principal, String path) {
    if (principal.platformAdmin()) {
      return true;
    }

    Matcher accountMatcher = ACCOUNT_PATTERN.matcher(path);
    if (!accountMatcher.matches()) {
      return true;
    }

    UUID pathAccountId = UUID.fromString(accountMatcher.group(1));
    if (!principal.accountId().equals(pathAccountId)) {
      return false;
    }

    return true;
  }

  /**
   * A membership pinned to one store (assignedStoreId != null, e.g. a cashier, or any
   * role the owner explicitly scoped to a single store) may only ever act on that store —
   * switching the active store in the UI does not reissue the token, so this must be
   * enforced server-side against the store baked into the token at login.
   */
  private boolean isAllowedStorePath(AuthPrincipal principal, String path) {
    if (principal.platformAdmin() || principal.assignedStoreId() == null) {
      return true;
    }

    Matcher storeMatcher = STORE_PATTERN.matcher(path);
    if (!storeMatcher.matches()) {
      return true;
    }

    UUID pathStoreId = UUID.fromString(storeMatcher.group(1));
    return principal.assignedStoreId().equals(pathStoreId);
  }

  private boolean isAllowedRole(AuthPrincipal principal, String method, String path) {
    if (path.startsWith("/api/platform/")) {
      return principal.platformAdmin();
    }

    if (principal.platformAdmin()) {
      return true;
    }

    if (!path.startsWith("/api/accounts/")) {
      return true;
    }

    if (path.matches("^/api/accounts/[0-9a-fA-F-]{36}/stores/?$")) {
      return isRead(method) || isOwnerOrManager(principal);
    }

    if (path.matches("^/api/accounts/[0-9a-fA-F-]{36}/members(?:/.*)?$")) {
      return isOwnerOrManager(principal);
    }

    if (path.matches("^/api/accounts/[0-9a-fA-F-]{36}/stores/[0-9a-fA-F-]{36}/products(?:/.*)?$")) {
      return isRead(method) || isOwnerOrManager(principal);
    }

    if (path.matches("^/api/accounts/[0-9a-fA-F-]{36}/stores/[0-9a-fA-F-]{36}/inventory(?:/.*)?$")) {
      return isRead(method) || isOwnerOrManager(principal);
    }

    if (path.matches("^/api/accounts/[0-9a-fA-F-]{36}/stores/[0-9a-fA-F-]{36}/sales(?:/.*)?$")) {
      if (isRead(method)) {
        return switch (principal.role()) {
          case OWNER, MANAGER, ACCOUNTANT, CASHIER -> true;
        };
      }
      if ("POST".equalsIgnoreCase(method)) {
        return switch (principal.role()) {
          case OWNER, MANAGER, CASHIER -> true;
          case ACCOUNTANT -> false;
        };
      }
      return isOwnerOrManager(principal);
    }

    if (path.matches("^/api/accounts/[0-9a-fA-F-]{36}/stores/[0-9a-fA-F-]{36}/customers(?:/.*)?$")) {
      return isRead(method) || "POST".equalsIgnoreCase(method);
    }

    if (path.matches("^/api/accounts/[0-9a-fA-F-]{36}/stores/[0-9a-fA-F-]{36}/debts(?:/.*)?$")) {
      return isRead(method) || "POST".equalsIgnoreCase(method);
    }

    if (path.matches("^/api/accounts/[0-9a-fA-F-]{36}/stores/[0-9a-fA-F-]{36}/expenses(?:/.*)?$")) {
      return switch (principal.role()) {
        case OWNER, MANAGER, ACCOUNTANT -> true;
        case CASHIER -> false;
      };
    }

    if (path.matches("^/api/accounts/[0-9a-fA-F-]{36}/stores/[0-9a-fA-F-]{36}/analytics(?:/.*)?$")) {
      return switch (principal.role()) {
        case OWNER, MANAGER, ACCOUNTANT -> true;
        case CASHIER -> false;
      };
    }

    if (path.matches("^/api/accounts/[0-9a-fA-F-]{36}/stores/[0-9a-fA-F-]{36}/purchase-suggestions(?:/.*)?$")) {
      if (isRead(method)) {
        return switch (principal.role()) {
          case OWNER, MANAGER, ACCOUNTANT -> true;
          case CASHIER -> false;
        };
      }
      return isOwnerOrManager(principal);
    }

    if (path.matches("^/api/accounts/[0-9a-fA-F-]{36}/stores/[0-9a-fA-F-]{36}/assistant(?:/.*)?$")) {
      return isOwnerOrManager(principal);
    }

    if (path.matches("^/api/accounts/[0-9a-fA-F-]{36}/stores/[0-9a-fA-F-]{36}/growth-opportunities(?:/.*)?$")) {
      return isRead(method) && isOwnerOrManager(principal);
    }

    return isOwnerOrManager(principal);
  }

  private boolean isRead(String method) {
    return "GET".equalsIgnoreCase(method) || "HEAD".equalsIgnoreCase(method);
  }

  private boolean isOwnerOrManager(AuthPrincipal principal) {
    return switch (principal.role()) {
      case OWNER, MANAGER -> true;
      case CASHIER, ACCOUNTANT -> false;
    };
  }
}
