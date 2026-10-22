package com.possaas.platform;

import com.possaas.auth.AuthPrincipal;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class PlatformHttpErrorLoggingFilter extends OncePerRequestFilter {
  private final PlatformHttpErrorService service;

  public PlatformHttpErrorLoggingFilter(PlatformHttpErrorService service) { this.service = service; }

  @Override
  protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    Throwable failure = null;
    try {
      chain.doFilter(request, response);
    } catch (ServletException | IOException | RuntimeException exception) {
      failure = exception;
      throw exception;
    } finally {
      int status = failure == null ? response.getStatus() : 500;
      if (status >= 500 && !request.getRequestURI().startsWith("/api/platform/system")) {
        try {
          service.record(currentUserId(), request.getMethod(), request.getRequestURI(), status,
              failure == null ? null : failure.getMessage());
        } catch (RuntimeException ignored) {
          // Error reporting must not mask the original HTTP failure.
        }
      }
    }
  }

  private UUID currentUserId() {
    Authentication auth = SecurityContextHolder.getContext().getAuthentication();
    return auth != null && auth.getPrincipal() instanceof AuthPrincipal principal ? principal.userId() : null;
  }
}
