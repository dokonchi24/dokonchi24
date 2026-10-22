package com.possaas.platform;

import com.possaas.auth.AuthPrincipal;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PlatformAuditService {
  private final PlatformAuditLogRepository repository;

  public PlatformAuditService(PlatformAuditLogRepository repository) {
    this.repository = repository;
  }

  @Transactional
  public void record(AuthPrincipal actor, UUID accountId, UUID storeId, String action, String description) {
    PlatformAuditLog log = new PlatformAuditLog();
    log.setActorUserId(actor.userId());
    log.setActorEmail(actor.email());
    log.setAccountId(accountId);
    log.setStoreId(storeId);
    log.setAction(action);
    log.setDescription(description);
    repository.save(log);
  }

  /** Запись без администратора — действие выполнила сама система (фоновая задача). */
  @Transactional
  public void recordSystem(UUID accountId, UUID storeId, String action, String description) {
    PlatformAuditLog log = new PlatformAuditLog();
    log.setActorUserId(null);
    log.setActorEmail("system");
    log.setAccountId(accountId);
    log.setStoreId(storeId);
    log.setAction(action);
    log.setDescription(description);
    repository.save(log);
  }

  @Transactional(readOnly = true)
  public PlatformAuditPageResponse list(UUID accountId, int page, int size) {
    int safeSize = Math.min(Math.max(size, 1), 100);
    var pageable = PageRequest.of(Math.max(page, 0), safeSize, Sort.by(Sort.Direction.DESC, "createdAt"));
    Page<PlatformAuditLog> result = accountId == null
        ? repository.findAllByOrderByCreatedAtDesc(pageable)
        : repository.findByAccountIdOrderByCreatedAtDesc(accountId, pageable);
    return new PlatformAuditPageResponse(result.getContent().stream().map(PlatformAuditResponse::from).toList(),
        result.getTotalElements(), result.getNumber(), result.getSize(), result.getTotalPages());
  }
}
