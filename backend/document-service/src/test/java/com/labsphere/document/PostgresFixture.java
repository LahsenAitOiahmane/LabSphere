package com.labsphere.document;

import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.sql.SQLException;
import java.util.UUID;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** Real disposable PostgreSQL 16. Tests never connect to local/Azure databases. */
abstract class PostgresFixture {
  private static final EmbeddedPostgres POSTGRES = start();
  private static final String PASSWORD = UUID.randomUUID().toString();

  static {
    try (var connection = POSTGRES.getPostgresDatabase().getConnection();
        var sql = connection.createStatement();
        var role =
            connection.prepareStatement(
                "SELECT format('CREATE ROLE svc_document LOGIN PASSWORD %L', CAST(? AS text))")) {
      // Role DDL cannot bind a password directly; PostgreSQL %L quotes the bound value.
      role.setString(1, PASSWORD);
      try (var command = role.executeQuery()) {
        if (!command.next()) throw new SQLException("Missing role creation statement");
        sql.execute(command.getString(1));
      }
      sql.execute("CREATE SCHEMA document AUTHORIZATION svc_document");
      sql.execute("REVOKE ALL ON SCHEMA public FROM PUBLIC");
      sql.execute("CREATE SCHEMA stock");
      sql.execute("CREATE TABLE stock.private_probe(id bigint)");
    } catch (SQLException error) {
      throw new ExceptionInInitializerError(error);
    }
    Runtime.getRuntime()
        .addShutdownHook(
            new Thread(
                () -> {
                  try {
                    POSTGRES.close();
                  } catch (IOException error) {
                    throw new UncheckedIOException(error);
                  }
                }));
  }

  private static EmbeddedPostgres start() {
    try {
      return EmbeddedPostgres.builder()
          .setServerConfig("listen_addresses", "127.0.0.1")
          .setLocaleConfig("locale", "C")
          .start();
    } catch (IOException error) {
      throw new UncheckedIOException(error);
    }
  }

  @DynamicPropertySource
  static void datasource(DynamicPropertyRegistry properties) {
    properties.add("spring.datasource.url", () -> POSTGRES.getJdbcUrl("svc_document", "postgres"));
    properties.add("spring.datasource.username", () -> "svc_document");
    properties.add("spring.datasource.password", () -> PASSWORD);
    properties.add("spring.flyway.default-schema", () -> "document");
  }
}
