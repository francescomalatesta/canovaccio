# N+1 guards and query-count assertions

Read with `SKILL.md` when a task sets up or changes how the project catches N+1 queries: the walking skeleton of a greenfield project, a convention proposal on an existing one, the fix of an N+1. Read only the row and section of the stack the project uses.

## Policy

- **Greenfield**: the walking skeleton turns the guard on, in development and test only, never in production, where a violation would turn a slow page into an error. Where the stack has no guard, the skeleton adds the query-count helper below and the first hot-path test that uses it.
- **Existing projects**: the guard is proposed as a `docs/conventions.md` entry at the delivery gate (see Project conventions in `workflow-rules`), never turned on silently: it can make existing tests fail. A fix of an N+1 adds a query-count assertion on the path it fixes.
- A test never turns the guard off to pass: the fix is eager loading where the code reads the relation.

## Guards by stack

| Stack | Guard in development and test | Query count in tests |
|---|---|---|
| Laravel (Eloquent) | `Model::preventLazyLoading(! $this->app->isProduction());` in `AppServiceProvider::boot` | `$this->expectsDatabaseQueryCount(n)`, or `DB::enableQueryLog()` and `count(DB::getQueryLog())` |
| Rails (Active Record) | `config.active_record.strict_loading_by_default = true` in `config/environments/development.rb` and `test.rb` (violations raise by default); for N+1 only, the `bullet` gem with `Bullet.raise = true` in test | count `sql.active_record` notifications with `ActiveSupport::Notifications.subscribed`, ignoring `SCHEMA` and cached queries |
| Django | none built in | `self.assertNumQueries(n)` in `TestCase`, `django_assert_num_queries` with pytest-django |
| SQLAlchemy | `lazy="raise_on_sql"` on relationships, or `.options(raiseload("*"))` on queries; with asyncio, lazy loads already fail | count with an event listener on `before_cursor_execute` |
| Spring Data JPA / Hibernate | `spring.jpa.open-in-view=false`; to-one associations `fetch = FetchType.LAZY` (JPA's default for them is eager) with explicit fetch joins or entity graphs | `hibernate.generate_statistics=true` in tests and `Statistics.getPrepareStatementCount()`, or a statement-count validator over a proxy datasource |
| Entity Framework Core | no lazy loading unless `UseLazyLoadingProxies` is on: keep it off; `Include` the relations read, `AsSplitQuery` when including several collections | a `DbCommandInterceptor` registered in tests that counts executed commands |
| Prisma | no lazy loading: N+1 comes from queries in loops; `include`/`select` or one query with `in` | `log: [{ emit: "event", level: "query" }]` and count `$on("query")` events |
| TypeORM | avoid lazy relations (`Promise` properties); `relations` or `leftJoinAndSelect` | a custom logger counting `logQuery` calls in tests |
| Sequelize | `include` the associations read | `logging: (sql) => count++` on the test connection |
| Drizzle | relational queries with `with` | a `logger` with `logQuery` counting calls |
| Mongoose | `populate` once on the result set, `.lean()` | `mongoose.set("debug", (coll, method) => count++)` in tests |
| Ecto | no lazy loading: unloaded associations raise `Ecto.Association.NotLoaded`; `Repo.preload` | attach a `:telemetry` handler to the repo's `[:app, :repo, :query]` event |
| GORM | `Preload`, `Joins` | a callback or logger that counts statements in tests |

When the stack is not listed, look for the ORM's strict or raise-on-lazy-load mode first, then for a query event or logger hook to count statements.

## Query-count assertions

- Assert on the hot paths of the task: the list, search or API endpoint, with **several** related rows in the fixture (at least three), so a query per row shows up as a larger count.
- Assert the exact count, or a bound that does not depend on the number of rows: two requests with 3 and 10 rows must issue the same number of queries.
- Keep the helper in one place of the test support code, and reuse it.
