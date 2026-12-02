# PostgreSQL

Read with `SKILL.md`, for code that touches PostgreSQL. Version-dependent items name the version; check the project's major version first.

## Indexes

- **Foreign keys are not indexed automatically.** Index the referencing columns when they are joined on, filtered on, or the parent is deleted or updated (cascades and `ON DELETE` checks scan the child table).
- **Composite order**: equality columns first, then the range or sort column. An index on `(a, b)` serves `a = ?`, `a = ? AND b = ?` and `a = ? ORDER BY b`, not `b = ?` alone.
- **Partial index** for a predicate almost every query repeats: `CREATE INDEX … ON orders (customer_id) WHERE deleted_at IS NULL`.
- **Expression index** when the query applies a function: `ON users (lower(email))` for `lower(email) = ?`, or the `citext` type.
- **Covering index** (`INCLUDE (…)`, PG 11+) when a hot query reads a few extra columns and an index-only scan matters.
- **`jsonb`, arrays, full text**: GIN (`jsonb_path_ops` for containment only). `ILIKE '%x%'` needs `pg_trgm` with a GIN index; a B-tree only serves `LIKE 'x%'` (with `text_pattern_ops` outside the C collation).
- **Large append-only tables ordered by time** (logs, events): a BRIN index on the timestamp is small and enough for range scans.

## Types

- `timestamptz` for instants, never `timestamp` without time zone for them.
- `numeric(p, s)` or integer minor units for money; never `real` or `double precision`.
- `text` (with a `CHECK` on length when there is a rule) rather than `varchar(n)`.
- `bigint GENERATED ALWAYS AS IDENTITY` for primary keys of growing and large tables; `serial` and `integer` overflow at 2.1 billion.
- `uuid` when ids are generated outside the database; prefer a time-ordered UUID (v7, `uuidv7()` in PG 18+) for primary keys of large tables, since random v4 keys scatter inserts across the index.
- `jsonb`, never `json`, unless the exact text must be kept.

## Concurrency

- Default isolation is READ COMMITTED: a read followed by a write can act on stale data. Use an atomic `UPDATE … SET n = n + 1`, a conditional `UPDATE … WHERE version = ?` checking the row count, or `SELECT … FOR UPDATE`.
- Upsert: `INSERT … ON CONFLICT (cols) DO UPDATE` or `DO NOTHING`, on a unique constraint or index.
- Job queues in a table: `SELECT … FOR UPDATE SKIP LOCKED LIMIT n`.
- Cross-process mutual exclusion without a row: `pg_advisory_xact_lock(key)`.
- Lock rows in a consistent order (by id) when a transaction locks several, to avoid deadlocks.

## Migrations on populated tables

Every DDL takes a lock; even a fast one waits behind long-running queries and blocks every query that arrives after it. Set `lock_timeout` (for example `SET lock_timeout = '5s'`) in migrations on growing and large tables, so a blocked migration fails and can be retried instead of stalling the app.

| Change | Safe form |
|---|---|
| add a column | fast with no default or a constant default (PG 11+); a volatile default (`now()`, `gen_random_uuid()`) rewrites the table: add the column nullable, backfill in batches, then set the default |
| add an index | `CREATE INDEX CONCURRENTLY`, outside a transaction (most migration tools need a flag to disable it for that migration); on failure it leaves an `INVALID` index to drop before retrying |
| add a unique constraint | `CREATE UNIQUE INDEX CONCURRENTLY`, then `ALTER TABLE … ADD CONSTRAINT … UNIQUE USING INDEX …` |
| add a foreign key | `ADD CONSTRAINT … FOREIGN KEY … NOT VALID`, then `VALIDATE CONSTRAINT` in a separate statement |
| set `NOT NULL` on an existing column | `ADD CONSTRAINT … CHECK (col IS NOT NULL) NOT VALID`, `VALIDATE CONSTRAINT`, then `SET NOT NULL` (PG 12+ skips the scan thanks to the valid check), then drop the check |
| change a column type | rewrites the table, except binary-compatible changes (`varchar(n)` to a larger `n` or to `text`): add a new column and expand/contract |
| rename a column or table | instant, but breaks the running code: expand/contract |
| drop a column | instant; only after the code no longer reads it (also from ORM caches of the column list) |

DDL is transactional in PostgreSQL, except `CONCURRENTLY` operations. A backfill runs in batches of a few thousand rows by primary key range, each in its own transaction.

## Queries

- `count(*)` reads every visible row: on large tables avoid exact counts in hot paths (estimate from `pg_class.reltuples`, or count up to a cap with a `LIMIT` subquery).
- `OFFSET n` reads and discards `n` rows: keyset pagination for deep pages.
- `NOT IN (subquery)` with nullable columns gives surprising results: use `NOT EXISTS`.
- `IN` with thousands of literal values: pass an array (`= ANY($1)`).

## Connections and timeouts

- Every connection is a server process (several MB): the app uses a pool, and the total of all pools stays under `max_connections` (100 by default). With many app instances, a pooler (PgBouncer in transaction mode) in front; it does not support session state across transactions (`SET`, session advisory locks, `LISTEN`), and prepared statements need PgBouncer 1.21+ with `max_prepared_statements`.
- `statement_timeout` for request paths, and `idle_in_transaction_session_timeout` so a transaction left open by a bug does not hold locks forever.

## Maintenance and growth

- Updates and deletes leave dead rows that autovacuum reclaims; mass deletes on large tables cause bloat. Retention on a large table is cheapest by dropping time partitions, but partitioning is a decision for the spec, not a default.
- After bulk loads, `ANALYZE` the table so the planner has statistics.

## Diagnostics

- `EXPLAIN (ANALYZE, BUFFERS) <query>` executes the query: only on the test database or a throwaway one, and for writes inside `BEGIN; … ROLLBACK;`. `EXPLAIN` alone shows the estimated plan without running it.
- Warning signs: `Seq Scan` on a growing or large table with a filter that removes most rows; `Sort Method: external merge Disk`; a `Nested Loop` with a large `loops` count; estimated rows far from actual (run `ANALYZE`).
- `pg_stat_statements` for the most expensive queries; `pg_stat_user_indexes` with `idx_scan = 0` for unused indexes; `pg_stat_user_tables.seq_scan` for tables read by scans.
- Migration linter: `squawk` (`npx --yes squawk-cli <migration.sql>`), on the SQL the migration tool generates.
- Foreign keys with no index whose leading columns match them:

  ```sql
  SELECT c.conrelid::regclass AS table_name, c.conname AS foreign_key
  FROM pg_constraint c
  WHERE c.contype = 'f'
    AND NOT EXISTS (
      SELECT 1 FROM pg_index i
      WHERE i.indrelid = c.conrelid
        AND (string_to_array(i.indkey::text, ' ')::int2[])[1:cardinality(c.conkey)] @> c.conkey
        AND (string_to_array(i.indkey::text, ' ')::int2[])[1:cardinality(c.conkey)] <@ c.conkey
    );
  ```
