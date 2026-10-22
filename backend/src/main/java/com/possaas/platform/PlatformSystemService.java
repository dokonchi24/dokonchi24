package com.possaas.platform;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PlatformSystemService {
  private static final Instant STARTED_AT = Instant.now();
  private final JdbcTemplate jdbcTemplate;
  private final PlatformHttpErrorRepository errorRepository;

  public PlatformSystemService(JdbcTemplate jdbcTemplate, PlatformHttpErrorRepository errorRepository) {
    this.jdbcTemplate = jdbcTemplate;
    this.errorRepository = errorRepository;
  }

  @Transactional(readOnly = true)
  public PlatformSystemStatusResponse status() {
    String database = "UP";
    try { jdbcTemplate.queryForObject("select 1", Integer.class); }
    catch (Exception exception) { database = "DOWN"; }
    Long size = queryLong("select pg_database_size(current_database())");
    String migration = queryString("select version from flyway_schema_history where success = true order by installed_rank desc limit 1");
    var errors = errorRepository.findAllByOrderByCreatedAtDesc(PageRequest.of(0, 20)).stream()
        .map(PlatformHttpErrorResponse::from).toList();
    String version = PlatformSystemService.class.getPackage().getImplementationVersion();
    return new PlatformSystemStatusResponse("pos-saas-backend", version == null ? "development" : version,
        database, size, migration, STARTED_AT, Instant.now(),
        errorRepository.countByCreatedAtAfter(Instant.now().minus(24, ChronoUnit.HOURS)), errors);
  }

  private Long queryLong(String sql) {
    try { return jdbcTemplate.queryForObject(sql, Long.class); }
    catch (Exception exception) { return null; }
  }

  private String queryString(String sql) {
    try { return jdbcTemplate.queryForObject(sql, String.class); }
    catch (Exception exception) { return null; }
  }
}
