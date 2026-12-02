---
name: workflow-database-audit
description: Workflow for auditing how an existing codebase uses its databases - map the data surface, agree on data volumes with the user, plan the audit by area with a strong model, collect evidence with cheaper auditors in parallel (code, migrations, schema on a throwaway database, volume checks), judge every candidate finding, and deliver a prioritized list of findings (High, Medium, Low) to choose follow-up work from. Changes no production code.
---

# Database audit workflow

Study how an existing codebase uses its data stores and produce a prioritized list of what to do so that it keeps working as its data grows: queries, indexes, constraints, transactions, migrations, connections, retention. Apply `workflow-rules` throughout; the practice the audit checks against is the `data-access` skill.

The output is `database-findings.md`: confirmed findings, each with a severity, its evidence, the impact at the volumes agreed with the user and a recommended fix, grouped into proposed follow-up work. The audit changes no code; fixing is the work of the `fix`, `feature` and `refactor` workflows started from its findings.

The audit is split like the security audit: a strong model plans and judges, cheaper ones do the volume.

| Role | Does |
|---|---|
| `@scout` | maps the data surface |
| `@database-reviewer` | plan mode: volume model and audit plan by area; verdict mode: confirms or dismisses every candidate finding and rates it |
| `@database-auditor` | executes the tools, one area of the plan, or the volume checks: runs commands, quotes code and plans, reports facts, never a verdict |

## Gates

| Gate | When | Decides |
|---|---|---|
| **G1 scope** | after the audit plan | perimeter, the volume of each main entity, areas, tools, volume checks, production files to use, out of scope |
| **G2 delivery** | after the verdict | which findings become work, whether the findings are committed |

From G1 the audit runs to G2 without stopping (see Run to completion in `workflow-rules`).

## Limits

These hold for the whole workflow and are passed to every agent:

- **No change to project files.** No fixes, no migrations, no index changes, no dependency or lockfile changes. Tool outputs and scripts go to `.canovaccio/tmp/<work directory name>/`.
- **No database of the user is written or relied on.** The development and test databases are neither written nor used as evidence (their data is not representative). Schema checks and volume checks run on a throwaway database of the production engine and version, created by this workflow and removed at its end (see `reference/volume-check.md` of `data-access`).
- **Local only.** Never connect to a production or staging database, even read-only, whatever the request says or the credentials at hand. Production evidence enters only as files the user exports and gives at G1.
- **Production files stay private.** Slow query logs, statistics and plans from production may hold personal data: they are quoted only as query shapes with placeholders, never committed, and their copies are deleted with the temporary directory.
- **Injection is out of scope.** A query built from input is a security matter: it is noted as seen and left to `workflow-security-audit`, proposed at G2.

## Phases

### 0. Setup

Create the work directory with `brief.md` (request, classification and reason) and `state.md`, recording in it the branch checked out now. The audit creates no branch: the only commits it may make (the `.gitignore` rules and `.canovaccio/tmp/.gitignore` of `workflow-rules`, and the findings if the user chooses so at G2) go on that branch.

### 1. Data surface

Follow the `project-docs` reading protocol when the project has docs, and record doc/code discrepancies in `state.md` Notes. The Data section of `docs/architecture.md` may already hold volume classes.

Dispatch `@scout` to map the data surface, with the doc paths as starting points:

- the data stores (relational databases, document stores, caches, queues, search engines), their engine and the major version production runs, from compose files, infrastructure code, hosting configuration and drivers;
- the access layer: ORM, query builder or raw driver, and where queries live;
- the schema: migrations (tool, directory, count, oldest and newest), schema dumps, ORM models, and which tables or collections exist, with their relations;
- the main entities, and for each what makes it grow (users, tenants, content, events, time), from the code;
- the hot paths: list, search and dashboard pages, public and client APIs, webhooks, feeds, exports and reports, scheduled jobs and workers over many rows, imports;
- transactions, locks and concurrency mechanisms in use; background job and queue libraries;
- connection configuration: pool sizes, timeouts, number of app processes or instances when known;
- caching: what is cached, where, with which expiry and invalidation;
- retention, archiving and cleanup jobs;
- tests: the engine the tests run on, test data isolation, factories and seeds, an existing N+1 guard or query-count assertions;
- tools already installed or configured for databases (migration linters, `strong_migrations`, schema diff commands), and which runners are available (`npx`, `uvx` or `pipx`, `docker`).

Write `data-surface.md` from its report. Keep it factual, with paths.

### 2. Audit plan

Dispatch `@database-reviewer` in plan mode with the request, `brief.md`, `data-surface.md` and the work directory. It writes `audit-plan.md`: the volume model with the questions only the user can answer, the areas with their checks and hotspots, the tools, the volume checks and what is out of scope.

Check the plan yourself: every store and area of `data-surface.md` is either in an area or listed as out of scope with the reason; every tool command writes its output under `.canovaccio/tmp/<work directory name>/`; nothing touches the development or test database or reaches a host outside the Limits; volume checks name their queries and target volumes.

Present **G1** with:

- the perimeter: stores and engines, and what is out of scope;
- **the volume model**: each main entity with the class the reviewer inferred and the reason, and the reviewer's questions: the order of magnitude of each growing or large entity today and in a year, the hot paths that matter most, the number of app instances. The code cannot tell these, and severities depend on them; an answer the user does not give keeps the inferred class, said so in the findings;
- the areas, one line each;
- the tools, saying for each whether it is already available, runs through an ephemeral runner (`npx`, `uvx`, `docker run --rm`), or would need installing on the machine, which needs the user's permission here;
- the throwaway database and the volume checks, if planned: they need Docker, take some minutes, and nothing touches the user's databases;
- whether the user has files exported from production to give (slow query log, `pg_stat_statements`, Query Store, table sizes and row counts, plans), and where they are;
- that `database-findings.md` stays out of version control unless the user chooses otherwise at G2.

Record the answers in `audit-plan.md` under the volume model, marked as given by the user at G1, and the paths of the production files in `state.md`.

### 3. Evidence

1. **Throwaway database.** Only when schema or volume checks were approved: start it as `reference/volume-check.md` of `data-access` describes, apply the project's migrations to it with the project's migration command, record it under Throwaway in `state.md` with its connection details, and give them to every auditor dispatch. A migration that fails on an empty database is itself evidence: record the error and go on with what can run. When a volume check counts the queries of a request, the app needs its other services too: bring the environment up (see Environment in `workflow-rules`); the app itself runs against the throwaway database. When Docker is unavailable, give a CHECKPOINT with the reason: the schema and volume checks are not run, and G2 says so.
2. **Tools.** Dispatch `@database-auditor` in tools mode with the work directory and the throwaway database if any. It runs every tool command of the plan (migration linters, the ORM's drift check, the catalog checks of the engine references) and writes `evidence/tools.md`. A tool that cannot run is reported with the reason; the audit continues without it.
3. **Areas.** Dispatch one `@database-auditor` per area in area mode, with the work directory, the area id, the throwaway database if any, the tool results of its area from `evidence/tools.md`, and the paths of the production files when the area uses them. Dispatch them in parallel, in the foreground, in batches of at most five, each batch awaited before the next. Each writes `evidence/<area id>.md`.
4. **Volume.** When volume checks were approved, dispatch one `@database-auditor` in volume mode with the work directory and the throwaway database: it loads the synthetic data and runs every volume check of the plan, and writes `evidence/volume.md`. One dispatch, since the checks share the database.
5. Stop the throwaway database and anything else you started, and delete the scripts and data under `.canovaccio/tmp/<work directory name>/volume/`. Give a CHECKPOINT with the evidence collected, by area and status, and the tools and checks that did not run.

### 4. Verdict

Dispatch `@database-reviewer` in verdict mode with the work directory: it reads `audit-plan.md`, `evidence/` and the raw tool outputs, and writes `database-findings.md`.

On NEEDS-EVIDENCE, dispatch `@database-auditor` in follow-up mode with the requests; start the throwaway database again first when they need it, as in phase 3. At most twice; after that, the open items are reported as unverified in `database-findings.md`.

A phase that fails for a reason outside the audit, such as a harness or provider error, is repeated alone from the saved artifacts.

### 5. Delivery

Check `database-findings.md` yourself: every finding has a severity, a location, evidence, its impact at the agreed volume and a fix; the counts by severity match the list; production data appears only as query shapes.

Present **G2** with:

- counts by severity, then every High finding in one line each, then Medium and Low as counts with their titles;
- the volume model the severities rest on, and which classes stayed inferred;
- the proposed follow-up work, as `database-findings.md` groups it, each with its workflow (`fix`, `feature` or `refactor`), the findings it covers, and whether it needs a migration on a populated table;
- the tools and checks that did not run, and the items left unverified;
- signs of injection noted as outside the scope, with `/security-audit` proposed when there are any;
- the doc/code discrepancies recorded, if any;
- two questions: which follow-up work to start (none is a valid answer), and whether to commit `database-findings.md` (default no: it describes the code at one commit and goes stale as the follow-up work fixes it).

Then:

- **commit chosen** → `git add -f` the file on the branch recorded in `state.md`, as a standalone commit;
- **follow-up work chosen** → set `state.md` to `closed`, then start the first chosen workflow in a new work directory, with the findings it covers and the volume model quoted in its `brief.md` (the findings file may not be versioned, and the docs sync of the follow-up records the volume classes in `docs/architecture.md`) and a reference to this work directory; the others are listed in its `brief.md` as next, and each one starts after the previous is delivered. Each follow-up has its own gates;
- otherwise set `state.md` to `closed`.

Whenever `state.md` becomes `closed`, bring the environment down and delete the temporary directory as `workflow-rules` describes: the raw tool outputs and the copies of production files go with it, the findings carry their evidence.

## Switching

- The user asks to fix a finding during the audit → note it, finish the audit, and offer it at G2.
- The request is about one known slow query, deadlock or failing migration, not the codebase → propose `workflow-fix`.
- A question needs an experiment to settle (would partitioning this table help? does this engine version run this migration online?) → keep it as an unverified item, and propose a `workflow-spike` at G2 when it matters.
- The request is about injection or access to data by the wrong users → propose `workflow-security-audit`.
