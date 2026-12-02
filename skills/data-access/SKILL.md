---
name: data-access
description: Pragmatic database practice for whoever writes or reviews code that reads or writes a data store - queries, indexes, constraints, transactions, migrations on populated tables, connections - read from signals in the task and from the volume of the data it touches, with one reference file per engine loaded only for the engine the task touches, and the over-engineering to refuse.
---

# Data access

For whoever writes or reviews code that talks to a data store: `@implementer` and `@task-reviewer` on a task that touches persistence, `@escalator` when the failure involves the database, `@closure-reviewer` planning the whole-work checks, the database audit. It does not apply to spike experiments, which are thrown away.

A task **touches persistence** when it writes or changes queries (raw or through an ORM or query builder), models and their relations, schema, migrations or seeds, transactions, connection or pool configuration, or cache and queue access. A task that does not, loads nothing here.

## Precedence

What is already decided wins over this guidance, as in `code-design`: the task and the approved artifacts, `docs/conventions.md`, then the established patterns of the surrounding code (its query layer, its migration tool, how it handles transactions). Never introduce a second way of doing what the codebase already does one way. It applies to the code the task writes or changes, never as a reason to rework queries or schema outside the task: that is a `fix`, a `refactor` or the follow-up of a database audit.

## Load only what the task touches

1. **Identify the engine** the task touches and its major version, from `docs/environment.md`, the compose file's image, the driver in the dependencies (`pg`, `psycopg`, `mysql2`, `PyMySQL`, `sqlite3`, `better-sqlite3`, `mssql`, `Microsoft.Data.SqlClient`, `mongodb`, `mongoose`, `redis`, `ioredis`…), the connection URL's scheme or the migrations' dialect.
2. **Read only the reference for that engine**, in this skill's `reference/` directory:

   | Engine | Reference |
   |---|---|
   | PostgreSQL | `reference/postgresql.md` |
   | MySQL, MariaDB | `reference/mysql.md` |
   | SQLite | `reference/sqlite.md` |
   | SQL Server, Azure SQL | `reference/sqlserver.md` |
   | MongoDB | `reference/mongodb.md` |
   | Redis, Valkey | `reference/redis.md` |

   Never read the reference of an engine the task does not touch, even when the project uses it elsewhere: a task on MySQL queries reads `mysql.md` alone, in a project that also has Redis. A task that touches two engines reads both.
3. **Read the other references only when asked**: `reference/orm-guards.md` when the task sets up or changes the N+1 guard or the query-count assertions (the greenfield walking skeleton, a convention proposal, a fix of an N+1), `reference/volume-check.md` when the workflow asks for a volume check.
4. An engine with no reference: apply this file alone, and say so in the report.

## Volume classes

Whether a pattern is a defect depends on how many rows it meets. Every main entity has a **volume class**:

- **bounded** — does not grow with use: configuration, lookup tables, roles, plans, countries. Up to thousands of rows.
- **growing** — grows with users, tenants or content: accounts, orders, documents, products. Assume millions within the project's life.
- **large** — grows with events or time: logs, events, messages, notifications, audit trails, metrics, history. Tens of millions and more, without end.

The classes live in the Data section of `docs/architecture.md`, written from the spec that introduced each entity, or from the answers given in a database audit; a spec may give an order of magnitude that overrides the class. When an entity has no class, infer it from what it is, as above, and say in the report that it was inferred.

A **hot path** is code that runs per request, per message or per item of a job on a growing or large entity: list and search pages, dashboards, APIs called by clients, webhooks, feeds, exports, scheduled jobs over all rows.

## Signals and moves

Each item is the signal in the task, then the move. With no signal, write the plain query the codebase's patterns suggest.

### Queries

- **Query inside a loop** (explicit, or lazy loading of a relation in a loop, a serializer or a template) → load the relation eagerly or batch by ids (`IN`, a join, the ORM's eager loading). The number of queries does not grow with the number of rows.
- **List read without a bound** on a growing or large entity → paginate, or cap and say where; keyset pagination (`WHERE (created_at, id) < (…) ORDER BY … LIMIT n`) when pages can be deep or the list is an infinite scroll or an export, `OFFSET` only for shallow pages.
- **Filtering, sorting, counting or aggregating in application code** on rows read from the database → push it into the query.
- **Counting to test existence** (`count(*) > 0`) → an existence query (`EXISTS`, `LIMIT 1`).
- **Reading whole rows of wide tables** (large text, JSON or binary columns) to use a few fields, on a hot path → select the columns needed.
- **Batch operations** (imports, backfills, mass updates, deletes, exports) → process in chunks of bounded size with set-based statements, never one row per statement, and never loading the whole set in memory.
- **A query built by concatenating input** → parameters. It is also a security finding.

### Indexes

- **A new query on a growing or large entity** filters, joins or sorts by columns no index serves → add the index in the same task, in its migration. In a composite index, the columns compared with equality come first, then the sort or range column.
- **A foreign key** whose engine does not index it automatically (see the engine reference), used in joins or cascading deletes → index it.
- **An expression or pattern on an indexed column** (`lower(email) = …`, `LIKE '%x'`, a cast, a function on the column) → an expression index, a normalized column, or the engine's text-search index; otherwise the index is not used.
- **Not a signal**: an index on a bounded table, an index per column "just in case", a second index whose columns are a prefix of an existing one.

### Integrity

- **An invariant the task requires** (uniqueness, a required relation, a value range, a state that cannot be null) → a constraint in the database (`UNIQUE`, foreign key, `NOT NULL`, `CHECK`) as well as the validation in the application. Validation alone loses to concurrent requests.
- **Types**: exact decimals or integer minor units for money, never floats; timestamps with an explicit time zone or stored in UTC by one rule; identifiers wide enough for a growing or large entity (64-bit).

### Transactions and concurrency

- **Several writes that must succeed or fail together** → one transaction.
- **Read, compute, write back** on a value others may write (a counter, a balance, a stock level, a quota, a sequence) → an atomic update (`SET n = n + 1`, a conditional update checking the affected rows), a row lock, or optimistic locking with a version column. Choose what the codebase already uses.
- **"Find or create" or "insert unless exists"** → the engine's upsert on a unique constraint, never a select followed by an insert.
- **A call to an external service, a file upload, an email or a long computation inside a transaction** → move it out: do it before, or after the commit through the codebase's job or outbox mechanism.
- **Transactions that span a user's think time or a whole job** → keep each transaction to the statements that need it.

### Migrations

A migration runs against tables that may already hold millions of rows, while the app serves requests.

- **Schema change on a growing or large table** → the safe form for the engine (see its reference): no table rewrite or long lock where the engine offers an online form; an index built without blocking writes; a `NOT NULL` or a foreign key added in steps.
- **Rename or type change of a column the running code uses** → expand and contract: add the new one, write both, backfill, switch the reads, drop the old one in a later release.
- **Backfill** → in batches, outside the schema migration's transaction when the tool allows, idempotent so it can be resumed.
- **A migration already applied** (merged, released, or run outside the developer's machine) → never edited: write a new one.
- **Destructive change** (drop a column or table, narrow a type) → only when the spec asks for it, after the code no longer uses it.

### Connections and resources

- **A connection opened per request or per item** → the pool the codebase uses, sized for the engine (see its reference); every connection returned, also on errors.
- **No time limit** on queries of a hot path or a job → the engine's statement timeout or the driver's, when the codebase sets one elsewhere.
- **Cache entries without expiry or invalidation**, and data that grows without retention (large entities) → a TTL or an invalidation point; a retention rule when the spec has one.

### Tests

- Tests run on the same engine and major version as production, on the isolated test database (see Test data isolation in `AGENTS.md`). SQLite or an in-memory fake in place of the production engine hides the defects this skill is about; a task that introduces one is a finding.
- When the project has an N+1 guard or query-count assertions (see `reference/orm-guards.md`), the task's tests on a hot path keep them on; never disable the guard to make a test pass.

## Over-engineering to refuse

Without a measured or declared need in the task:

- a cache layer, read replicas, sharding, partitioning, a search engine or a second store;
- denormalized copies, materialized views or counters kept in sync by hand;
- an index on every column, or on bounded tables;
- a repository or data-access layer that only forwards to the ORM, unlike the rest of the codebase;
- hand-written SQL where the ORM's query is correct and efficient, or the reverse.

## Writing

Apply it while writing, without announcing it. Read the engine reference before writing a migration or a query on a hot path. In your report, list in one line each the data-access moves you made, with the signal (`index on orders(customer_id, created_at): new customer history page on a growing table`, `upsert on (workspace_id, slug): find-or-create raced`), the volume classes you inferred, and any signal you judged too weak to act on. No moves is a normal outcome: say "none".

## Reviewing

Review only the code the task wrote or changed, including its migrations. Read the engine reference first. Tag the findings `data`. Each one names the signal with file:line, the volume class of the entity, and the smallest fix.

Severity:

- **Critical** — the change can lose or corrupt data: a migration that drops or rewrites data the spec does not ask to change, a race on money, stock or quotas that produces wrong values, a destructive change while the code still uses the column.
- **Important** — a realistic failure at the volume class of the entity:
  - a query in a loop, or an unbounded read, on a hot path over a growing or large entity;
  - a new query on a growing or large entity that no index serves;
  - a migration that rewrites or locks a growing or large table where a safe form exists;
  - an invariant the task requires with no constraint, where concurrent writes make violations realistic;
  - an external call inside a transaction;
  - tests of the task running on another engine than production, or with the N+1 guard turned off.
- **Minor** — every other signal: a missing bound or index on a bounded table that may grow, a wide select, an `OFFSET` on shallow pages, a type that works but is not the engine's best fit; and the over-engineering above.
- **Not a finding**: volumes beyond what the classes or the spec state, an index the reviewer would have composed differently with the same effect, queries the task did not touch.
