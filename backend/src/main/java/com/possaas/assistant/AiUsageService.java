package com.possaas.assistant;

import com.openai.models.responses.ResponseUsage;
import com.possaas.stores.Store;
import com.possaas.stores.StoreRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AiUsageService {

  private final AiUsageRepository usageRepository;
  private final StoreRepository storeRepository;
  private final int dailyLimit;

  public AiUsageService(
      AiUsageRepository usageRepository,
      StoreRepository storeRepository,
      @Value("${app.openai.daily-request-limit:20}") int dailyLimit) {
    this.usageRepository = usageRepository;
    this.storeRepository = storeRepository;
    this.dailyLimit = Math.max(1, dailyLimit);
  }

  @Transactional
  public synchronized AiUsageRecord reserve(
      UUID accountId,
      UUID storeId,
      UUID userId,
      String feature,
      String model) {
    TimeWindow window = today(accountId, storeId);
    long used = usageRepository
        .countByAccountIdAndStoreIdAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(
            accountId, storeId, window.from(), window.to());
    if (used >= dailyLimit) return null;

    AiUsageRecord record = new AiUsageRecord();
    record.setAccountId(accountId);
    record.setStoreId(storeId);
    record.setUserId(userId);
    record.setFeature(feature);
    record.setModel(model);
    record.setStatus("REQUESTED");
    return usageRepository.save(record);
  }

  @Transactional
  public void markSucceeded(AiUsageRecord record, ResponseUsage usage) {
    record.setStatus("SUCCEEDED");
    record.setErrorCode(null);
    if (usage != null) {
      record.setInputTokens(usage.inputTokens());
      record.setOutputTokens(usage.outputTokens());
    }
    usageRepository.save(record);
  }

  @Transactional
  public void markFailed(AiUsageRecord record, String errorCode) {
    record.setStatus("FAILED");
    record.setErrorCode(errorCode);
    usageRepository.save(record);
  }

  @Transactional(readOnly = true)
  public AiUsageStatusResponse status(UUID accountId, UUID storeId, boolean configured) {
    TimeWindow window = today(accountId, storeId);
    List<AiUsageRecord> records = usageRepository
        .findByAccountIdAndStoreIdAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(
            accountId, storeId, window.from(), window.to());
    long inputTokens = records.stream().mapToLong(AiUsageRecord::getInputTokens).sum();
    long outputTokens = records.stream().mapToLong(AiUsageRecord::getOutputTokens).sum();
    return new AiUsageStatusResponse(
        configured,
        dailyLimit,
        records.size(),
        Math.max(0, dailyLimit - records.size()),
        inputTokens,
        outputTokens);
  }

  private TimeWindow today(UUID accountId, UUID storeId) {
    Store store = storeRepository.findByIdAndAccountId(storeId, accountId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Store not found"));
    ZoneId zone = ZoneId.of(store.getTimezone());
    LocalDate date = LocalDate.now(zone);
    Instant from = date.atStartOfDay(zone).toInstant();
    Instant to = date.plusDays(1).atStartOfDay(zone).toInstant();
    return new TimeWindow(from, to);
  }

  private record TimeWindow(Instant from, Instant to) {}
}
