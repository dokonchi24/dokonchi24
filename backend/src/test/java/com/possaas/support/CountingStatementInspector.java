package com.possaas.support;

import java.util.concurrent.atomic.AtomicLong;
import org.hibernate.resource.jdbc.spi.StatementInspector;

/**
 * Считает реально выполненные SQL-запросы. Статистика Hibernate для этого не годится:
 * повторный findById по одному и тому же SQL переиспользует prepared statement,
 * и N+1 по идентификатору в её счётчиках не виден вовсе.
 */
public class CountingStatementInspector implements StatementInspector {

  private static final AtomicLong COUNTER = new AtomicLong();

  public static void reset() {
    COUNTER.set(0);
  }

  public static long count() {
    return COUNTER.get();
  }

  @Override
  public String inspect(String sql) {
    COUNTER.incrementAndGet();
    return sql;
  }
}
