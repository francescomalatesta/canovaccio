# MySQL and MariaDB

Read with `SKILL.md`, for code that touches MySQL or MariaDB with InnoDB, the only engine to use for application tables. Lines marked **MariaDB** say where it differs; version-dependent items name the version.

## Primary keys and indexes

- **The primary key is the clustered index**: rows are stored in its order, and every secondary index carries a copy of it. Keep it short and increasing: `BIGINT UNSIGNED AUTO_INCREMENT`, or a time-ordered UUID (v7) stored as `BINARY(16)`. A random UUID v4 as primary key scatters inserts and bloats every secondary index; `CHAR(36)` doubles the cost again.
- **Foreign keys**: InnoDB requires an index on the referencing columns and creates one when none exists, so foreign keys are always indexed; check that a composite one is not left as a redundant prefix of another index.
- **Leftmost prefix**: an index on `(a, b, c)` serves conditions on `a`, `a, b`, `a, b, c`; equality columns first, then the range or sort column. A range on a middle column stops the use of the columns after it.
- **Functions on columns** prevent index use: functional key parts need MySQL 8.0.13+; otherwise, and on **MariaDB**, index a generated column holding the expression.
- **Implicit conversions** prevent index use: comparing a string column with a number (`WHERE code = 123`) or across different collations converts every row. Bind parameters with the column's type.
- Indexes on `TEXT` and long `VARCHAR` need a prefix length; the key is limited to 3072 bytes. `LIKE '%x%'` uses no index: a `FULLTEXT` index or a search engine.
- Before dropping an index on a large table, make it `INVISIBLE` (MySQL 8.0; **MariaDB** 10.6+ `IGNORED`) and watch the queries.

## Configuration that changes behavior

- Character set `utf8mb4`, never `utf8` (an alias of the 3-byte `utf8mb3`, which cannot store emoji and other characters).
- The default collations are case-insensitive, and MySQL 8.0's `utf8mb4_0900_ai_ci` is also accent-insensitive: `'é' = 'e'`, and a `UNIQUE` index treats them as duplicates. Choose the collation per column when that matters (`utf8mb4_bin`, `utf8mb4_0900_as_cs`).
- Strict SQL mode (`STRICT_TRANS_TABLES`, default since 5.7) must stay on: without it, invalid values are truncated or zeroed with a warning instead of an error. Check that neither the server configuration nor the ORM's connection options remove it.

## Types

- `DECIMAL(p, s)` for money; never `FLOAT` or `DOUBLE`.
- `DATETIME` storing UTC, by one rule for the whole application; `TIMESTAMP` converts with the session time zone and ends in 2038.
- `BIGINT` keys for growing and large tables.
- `JSON` is a validated binary type in MySQL; in **MariaDB** it is an alias of `LONGTEXT` with a `JSON_VALID` check, so it is not indexed or compared as JSON.
- `TINYINT(1)` is the boolean convention; `ENUM` changes need a DDL, prefer a lookup table or a `CHECK` (enforced from MySQL 8.0.16, **MariaDB** 10.2).

## Concurrency

- Default isolation is REPEATABLE READ. Locking reads (`SELECT … FOR UPDATE`) and updates on ranges take gap and next-key locks, so concurrent inserts into the same range block and deadlocks are common: keep transactions short, lock in a consistent order, and retry the whole transaction on deadlock (error 1213) and lock wait timeout (1205).
- Atomic updates: `UPDATE … SET stock = stock - 1 WHERE id = ? AND stock > 0`, checking the affected rows.
- Upsert: `INSERT … ON DUPLICATE KEY UPDATE`, on a unique key. `REPLACE` deletes and reinserts, firing deletes and cascades: avoid it.
- Job queues in a table: `FOR UPDATE SKIP LOCKED` (MySQL 8.0, **MariaDB** 10.6).

## Migrations on populated tables

- **DDL is not transactional**: each statement commits implicitly, and a migration that fails halfway leaves its first statements applied. One DDL per migration, or migrations written to be re-run.
- **Metadata locks**: every DDL waits for transactions open on the table and blocks every query that arrives after it. Set `lock_wait_timeout` low (a few seconds) in migrations so a blocked one fails instead of stalling the app.
- **Online DDL**: state the algorithm, so MySQL fails instead of silently copying the table: `ALTER TABLE … ADD COLUMN …, ALGORITHM=INSTANT` (MySQL 8.0; any position from 8.0.29; **MariaDB** 10.3+), `ALGORITHM=INPLACE, LOCK=NONE` for adding an index. Changing a column's type, charset or nullability usually needs `ALGORITHM=COPY`, which blocks writes.
- On large tables, when the change cannot be instant or in place without a lock: `gh-ost` or `pt-online-schema-change`, a decision for the spec.
- Backfills in batches by primary key range, each in its own transaction.

## Queries

- `OFFSET n` reads and discards `n` rows: keyset pagination for deep pages. `ORDER BY RAND()` sorts the whole table.
- `ORDER BY` on columns no index serves shows `Using filesort`; `GROUP BY` or `DISTINCT` without a matching index shows `Using temporary`.
- `SELECT COUNT(*)` on InnoDB scans an index: avoid exact counts of large tables in hot paths.

## Connections and timeouts

- One thread per connection, `max_connections` 151 by default: the app uses a pool and the sum of all pools stays under it. `wait_timeout` closes idle connections: the pool must validate or recycle them before.
- Time limit on reads: `max_execution_time` (milliseconds, `SELECT` only) or the `MAX_EXECUTION_TIME(n)` hint; **MariaDB**: `max_statement_time` (seconds).

## Diagnostics

- `EXPLAIN` shows the plan: warning signs are `type: ALL` (full scan) on a growing or large table, `rows` far above the result, `Using filesort` and `Using temporary` on hot queries. `EXPLAIN ANALYZE` (MySQL 8.0.18+) executes the query; **MariaDB**: `ANALYZE <statement>`, which also executes it. Run them only on the test database or a throwaway one.
- Slow query log (`slow_query_log`, `long_query_time`, `log_queries_not_using_indexes`); `performance_schema.events_statements_summary_by_digest` for the most expensive statements.
- `sys.schema_redundant_indexes` and `sys.schema_unused_indexes` (MySQL; on **MariaDB** use `information_schema.STATISTICS` and compare index prefixes yourself). Unused indexes are meaningful only on a server that served real traffic.
