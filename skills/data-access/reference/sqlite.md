# SQLite

Read with `SKILL.md`, for code that touches SQLite. Version-dependent items name the SQLite version, which is the library linked by the driver, not a server.

## Per-connection settings

Several settings are per connection and off by default: set them where the codebase opens connections, for every connection.

- `PRAGMA foreign_keys = ON` — without it, foreign keys are declared but never enforced.
- `PRAGMA busy_timeout = <ms>` — without it, a write that meets another writer fails at once with `SQLITE_BUSY`.
- `PRAGMA journal_mode = WAL` (persistent, stored in the file) — readers no longer block the writer and the writer no longer blocks readers. With WAL, `PRAGMA synchronous = NORMAL` is safe against corruption and faster.

## One writer at a time

- SQLite allows one write transaction at a time for the whole database. Keep write transactions short, and never hold one across a network call or a user's think time.
- Start write transactions with `BEGIN IMMEDIATE`: a deferred transaction that reads, then writes, can fail with `SQLITE_BUSY` at the write even with a busy timeout, because its snapshot is stale.
- Heavy concurrent writes from many processes, several app servers, or a database file on a network filesystem are signs that SQLite no longer fits: a finding for the spec, not something to work around in code.

## Types and constraints

- Column types are affinities, not rules: a `TEXT` value can land in an `INTEGER` column. Use `STRICT` tables (3.37+), or `CHECK (typeof(col) = 'integer')` on the columns that matter.
- No decimal type: money as integer minor units (cents).
- No date type: one representation for the whole application, ISO-8601 `TEXT` in UTC or integer Unix time.
- `INTEGER PRIMARY KEY` is the rowid itself and the cheapest key. `AUTOINCREMENT` only when ids must never be reused; it costs an extra table lookup on each insert.
- Upsert: `INSERT … ON CONFLICT (cols) DO UPDATE` (3.24+); `RETURNING` from 3.35.

## Indexes and queries

- The general rules of `SKILL.md` apply: equality columns first in composite indexes, expression indexes (3.9+) and partial indexes (3.8+) are available.
- `LIKE` is case-insensitive for ASCII by default and uses an index only for a prefix pattern and when the index's collation matches (`COLLATE NOCASE` on the column, or `PRAGMA case_sensitive_like`).
- Run `PRAGMA optimize` periodically (for example when closing long-lived connections) so the planner has statistics.

## Migrations

- `ALTER TABLE` supports only renaming a table or a column (3.25+), adding a column (no `PRIMARY KEY` or `UNIQUE`, and `NOT NULL` needs a non-null default) and dropping a column (3.35+, with restrictions). Any other change rebuilds the table: create the new table, copy the rows, drop the old one, rename, inside one transaction with foreign keys checked afterwards (`PRAGMA foreign_key_check`). Many ORMs generate this rebuild silently: on a growing or large table, check what the migration does, since it rewrites and locks the whole database for its duration.
- DDL is transactional.

## Operations

- Back up with `VACUUM INTO 'file'` (3.27+) or the backup API, never by copying the file of a database in use (and its `-wal` file).
- Mass deletes leave free pages; `VACUUM` rewrites the whole file and needs twice its size.

## Tests

When production runs on SQLite, tests run on SQLite with the same pragmas. When production runs on another engine, SQLite in tests is the finding of `SKILL.md`: its locking, typing and SQL differ.

## Diagnostics

- `EXPLAIN QUERY PLAN <query>`: `SCAN <table>` is a full scan, `SEARCH <table> USING INDEX …` an index lookup, `USE TEMP B-TREE FOR ORDER BY` a sort no index serves.
- `PRAGMA integrity_check` and `PRAGMA foreign_key_check` after migrations that rebuild tables.
