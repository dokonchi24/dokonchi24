package com.possaas.platform;

import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PlatformHttpErrorService {
  private final PlatformHttpErrorRepository repository;

  public PlatformHttpErrorService(PlatformHttpErrorRepository repository) { this.repository = repository; }

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public void record(UUID userId, String method, String path, int status, String message) {
    try {
      PlatformHttpError error = new PlatformHttpError();
      error.setUserId(userId);
      error.setMethod(method);
      error.setPath(path.length() > 1000 ? path.substring(0, 1000) : path);
      error.setStatus(status);
      error.setMessage(message == null ? null : message.substring(0, Math.min(message.length(), 2000)));
      repository.save(error);
    } catch (RuntimeException ignored) {
      // Error reporting must never mask the original HTTP failure.
    }
  }
}
