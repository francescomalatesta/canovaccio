# Volume check

How to see how a query behaves at the volume its data will reach, on a throwaway database. Read it with `SKILL.md` and the reference of the engine, only when a workflow asks for a volume check:

| Workflow | When | Who runs it |
|---|---|---|
| fix | the bug is slowness, a timeout or lock contention that needs volume to reproduce | the controller, while reproducing; again after the fix |
| feature, batch | the spec's Data changes put a query of the work on a hot path over a **large** entity | `@closure-auditor`, from the closure plan |
| refactor | `invariants.md` has a performance invariant | `@closure-auditor`, from the closure plan |
| database-audit | the user approved runtime checks at G1 | `@database-auditor` in volume mode |

## Limits

- **Never the development database, never the shared test database**, never a deployed one. The check runs on a database created for it and removed at the end.
- **Same engine and major version as production**, taken from `docs/environment.md` or the compose file's image tag. A different engine or version makes the plans meaningless.
- **The project's own schema**: apply the project's migrations with its migration command, pointed at the throwaway database through the connection variable the project reads. Never a schema written by hand.
- **Synthetic data only.** Production data is never copied into it.
- Files go under `.canovaccio/tmp/<work directory name>/volume/`; nothing is written into the project.

## 1. Start the throwaway database

- **Server engines** (PostgreSQL, MySQL, MariaDB, SQL Server, MongoDB, Redis): a container of the production image and tag, on a port Docker picks, bound to `127.0.0.1`, removed when stopped:

  ```sh
  docker run -d --rm --name <compose project>-canovaccio-volume \
    -e <the image's password and database variables> \
    -p 127.0.0.1::<engine port> <image>:<tag>
  docker port <compose project>-canovaccio-volume <engine port>   # the host port to use
  ```

  `<compose project>` is the checkout's Compose project name, so that checkouts never collide (see `project-isolation`). Wait for the engine's own readiness command (`pg_isready`, `mysqladmin ping`, `mongosh --eval "db.runCommand({ ping: 1 })"`, `redis-cli ping`), never a fixed sleep. Record the container under Throwaway in `state.md` when you are the controller, or in your report when you are an agent.
- **SQLite**: a database file in the `volume/` directory.
- **Docker unavailable**: the check is not run. Report it with the reason; never fall back to the development or test database.

## 2. Load synthetic data

- Size each table to the order of magnitude the spec or the audit states; otherwise to its volume class: bounded 10³, growing 10⁶, large 10⁷. Cap each table at 10⁶ rows by default, and at 10⁵ when the machine is slow or the load takes more than a few minutes; report the scale used against the target, since a plan at 10⁶ rows usually matches one at 10⁷, but not always.
- Shape matters more than count: realistic fan-out per parent (orders per customer), **skew** (a few tenants or customers own most rows), the proportion of soft-deleted, archived or null values the queries filter on, dates spread over the period the queries range over.
- Load with set-based statements, not the application's factories one row at a time: `generate_series` (PostgreSQL), a recursive CTE (MySQL 8, MariaDB, SQLite, SQL Server), `insertMany` in batches of 10⁴ (MongoDB), pipelined commands (Redis). Write the script in the `volume/` directory and keep it in the report, so the check can be repeated.
- Refresh the statistics after loading: `ANALYZE` (PostgreSQL, SQLite), `ANALYZE TABLE` (MySQL, MariaDB), `UPDATE STATISTICS` (SQL Server).

## 3. Measure

- Run each query **as the application issues it**: take the SQL from the code or from the query log of a test, with representative parameters, including the skewed case (the biggest tenant) and a deep page when the query paginates.
- Capture the plan with the engine's command (see its reference), executing the query (`EXPLAIN ANALYZE` and equivalents) since the database is throwaway; wrap writes in a transaction rolled back.
- Record per query: the query, the parameters, the rows in the tables it reads, the plan excerpt that matters (scan or seek, rows examined against rows returned, sorts, spills), and the execution time. The plan's shape is the evidence; the time on a laptop is an indication.
- For N+1 and query counts at volume, start the app against the throwaway database (on a free port, as the workflow starts the app elsewhere) and count the queries one request issues, with the query log or the helper of `orm-guards.md`.
- For a fix: run the same measure before and after the change, and put both in `repro.md` and `closure.md`.

## 4. Clean up

Stop and remove the container (`docker stop <name>`; `--rm` removes it with its anonymous volume), delete the `volume/` directory, and check with `docker ps` that nothing is left.

## Data from production

The user may give files exported from production: a slow query log, `pg_stat_statements` or Query Store output, table sizes and row counts, plans. They are evidence for the volume classes, the hot paths and the queries to check, read where the user put them or copied under `volume/`.

- Never connect to a production or staging database, even read-only, even when credentials are at hand: the user exports, the workflow reads.
- These files can hold personal data inside query text and parameters. Quote only the query shape, with literal values replaced by placeholders; never commit them; delete the copies with the `volume/` directory.
