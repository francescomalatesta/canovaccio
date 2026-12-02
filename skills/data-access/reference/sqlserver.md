# SQL Server

Read with `SKILL.md`, for code that touches SQL Server or Azure SQL. Some features depend on the edition (Enterprise, Standard, Developer, Azure SQL): check which one production runs before relying on them.

## Keys and indexes

- **The primary key is the clustered index by default**: rows are stored in its order. Keep it narrow and increasing: `BIGINT IDENTITY`, or a `SEQUENCE`. A `uniqueidentifier` filled with `NEWID()` as clustered key scatters inserts and fragments the table; use `NEWSEQUENTIALID()` as default, or keep the GUID as a non-clustered unique key next to an identity clustered key.
- **Foreign keys are not indexed automatically**: index the referencing columns used in joins and cascades.
- Composite order: equality columns first, then the range or sort column. `INCLUDE (…)` columns make a covering index and avoid key lookups on hot queries.
- **Filtered indexes** (`WHERE deleted_at IS NULL`) for predicates almost every query repeats; a unique filtered index gives uniqueness among active rows.

## Parameters and plans

- **Implicit conversions** prevent index seeks: an `nvarchar` parameter compared with a `varchar` column converts the column. Many drivers send strings as `nvarchar` by default (ADO.NET and EF Core for `string` unless the column is mapped as non-Unicode, `IsUnicode(false)`; the JDBC driver unless `sendStringParametersAsUnicode=false`). Match parameter types to column types.
- **Parameter sniffing**: a cached plan built for one parameter value can be very bad for another when data is skewed (one tenant with most rows). Fix the query or the index first; `OPTION (RECOMPILE)` or `OPTIMIZE FOR` only on the statement that needs it.

## Concurrency

- Default READ COMMITTED uses locks: readers wait for writers and writers for readers. `READ_COMMITTED_SNAPSHOT` (row versioning) removes most of those waits; it is on by default in Azure SQL Database and a database-level decision elsewhere.
- `WITH (NOLOCK)` is not a fix: it reads uncommitted data and can return missing or duplicated rows.
- Upsert: `MERGE` is not safe under concurrency without hints; use `UPDATE` then `INSERT` inside a transaction with `UPDLOCK, HOLDLOCK` on the first statement, or insert and handle the unique-key violation.
- Atomic updates: `UPDATE … SET qty = qty - 1 OUTPUT inserted.qty WHERE id = @id AND qty > 0`.
- **Lock escalation**: a statement holding about 5,000 row locks on one table escalates to a table lock, blocking everyone. Run mass updates and deletes in batches well below that.

## Migrations on populated tables

- DDL is transactional.
- Adding a `NOT NULL` column with a constant default is a metadata-only change on Enterprise and Azure SQL (2012+); on other editions it updates every row.
- `CREATE INDEX … WITH (ONLINE = ON)` keeps the table available, but only on Enterprise, Developer and Azure SQL; elsewhere the build blocks writes and needs a maintenance window, a decision for the spec. `RESUMABLE = ON` (2017+ for rebuilds, 2019+ for creates) lets a long build pause.
- Changing a column's type or nullability usually rewrites the table: expand/contract.
- Backfills in batches by key range, each in its own transaction, below the lock escalation threshold.

## Types

- `datetime2` for local timestamps by one rule, `datetimeoffset` for instants with their offset; not `datetime`.
- `decimal(p, s)` for money, not `money` (four decimals, rounding errors in division) or `float`.
- `bigint` keys for growing and large tables. `nvarchar` only where Unicode is needed, consistently; `nvarchar(max)` cannot be an index key.

## Queries

- `OFFSET … FETCH` needs an `ORDER BY` and reads the skipped rows: keyset pagination for deep pages.
- Scalar user-defined functions and multi-statement table functions in `WHERE` or `SELECT` run row by row in older versions: avoid them on hot paths.

## Connections and timeouts

- Client libraries pool connections by connection string: never build connection strings per request with varying values.
- The default command timeout (30 s in ADO.NET) cancels the statement but not a transaction left open: on timeout, roll back explicitly.

## Diagnostics

- The actual execution plan (`SET STATISTICS XML ON`), with `SET STATISTICS IO, TIME ON`: warning signs are an `Index Scan` or `Table Scan` on a growing or large table, `Key Lookup` in a loop, `CONVERT_IMPLICIT` in a predicate, sort or hash spills to `tempdb`.
- Query Store for the most expensive queries and plan regressions.
- `sys.dm_db_missing_index_details` gives suggestions only: it ignores existing indexes and column order. `sys.dm_db_index_usage_stats` for unused indexes, meaningful only on a server that served real traffic.
