# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added
- Single-pass closure review for small changes (`@closure-reviewer-lite`, on DeepSeek V4 Pro): a feature, refactor or fix within 400 changed lines and two tasks, with no migration, volume check, security-sensitive code or approved prototype, is reviewed in one pass that reads the whole diff and gives the verdict; anything larger keeps the three phases with Claude planning and judging, and the single pass escalates to them when it cannot judge
- Database practice for every workflow (`data-access` skill): code that reads or writes a data store is written and reviewed for the volume class of its data (bounded, growing, large), with one reference per engine (PostgreSQL, MySQL and MariaDB, SQLite, SQL Server, MongoDB, Redis) read only for the engine a task touches; the implementer reports its data-access moves, the task reviewer reports `data` findings, specs state volume classes and data changes, the closure review checks migrations, indexes and constraints across the change, slow or locking bugs and hot queries on large tables are measured on a throwaway database with synthetic data, and new projects turn on their stack's N+1 guard in development and test
- Database audit workflow (`/database-audit`): maps how an existing codebase uses its data stores, agrees the data volumes with the user, collects evidence by area in parallel and on a throwaway database at those volumes, and ends with findings rated High, Medium or Low and the follow-up work to choose from; changes no code and never touches the user's databases
- E2E tests run in Docker, with the project's own runner, when the machine lacks what that runner needs: browsers, system libraries and runner binaries are never installed, the conductor decides once per work whether E2E runs locally, in Docker or not at all, and records it for every agent and the final verification; the Docker method holds for any runner, with Playwright (browser only, tests and app on the host) and Cypress (whole run in the container) as worked examples, and the install commands of those two denied as a safety net
- Pragmatic SOLID design guidance (`code-design` skill): the implementer structures the code it touches only where a signal in the task calls for it and reports the moves it made, the task reviewer reports `structure` findings (Minor by default, Important only with a concrete consequence, over-engineering included), the escalator considers structure as a root cause, and the refactor workflow justifies its target design in the same terms
- Task tracker statuses roll up the parent chain: starting the first task of a story of an epic puts the task, the story and the epic in progress, and a parent reaches in review or done only when all its children have (`Parents: off` in the preference turns it off)
- Sub-items of the tracked item are read in discovery and paired with the plan's tasks, approved with the plan, so they move with their own implementation and review

### Changed
- Pipelined review: the review of a task runs at the same time as the implementation of the next one when that one does not depend on it and the review needs no run on the working tree; the reviewer reads the task through git at its commit range and lists the runs it could not make, and fix rounds and escalations are still reviewed before anything else
- The closing steps run together: after the last task, the final verification runs in the background (`verify.mjs start` and `wait`, `--batch` for a story of a batch) while `@doc-writer` syncs the docs, `@closure-reviewer` plans the review and, when due, `@design-reviewer` reviews the UI; the docs are committed once the verification has recorded
- A closure plan with more than ten items splits them into two or three lanes, executed by one `@closure-auditor` each at the same time: lane 1 runs the commands, the others only read and quote
- Each task's affected tests and scoped quality checks run once on its commit, recorded by `verify.mjs task-run`; the task reviewer reads the record with `verify.mjs task-check` and runs only what it misses or has a reason to doubt, instead of running the same commands again
- Quality checks (format, lint, static analysis, docs and boundary checks) follow the test scope: during the work they run on the changed files only, and the aggregate target (`make quality`) runs once, in the final verification
- The commands that run only what a change affects (the stack's selection of affected tests, one test with its seed, quality checks on given files) are recorded in a Scoped runs section of `docs/environment.md` and given to every agent that runs tests
- Flaky tests are run again alone with their seed, at most twice, recorded and reported as follow-up work, never by looping the whole suite until it passes
- Commits that change only docs or the changelog keep the final verification valid in `verify.mjs` and `batch.mjs`, as the rules already said, and the verification accepts docs written while it runs
- Feature specs and plans presented together at G1 are reviewed by one `@spec-reviewer` dispatch instead of two, in single features and in the planning of batch and plan-only stories
- Plans draw a task boundary only where a reviewer could reject one task and approve its neighbor: setup, migrations, helpers and docs fold into the task that needs them, a typical feature has one to four tasks, and a plan with more says why; the spec reviewer flags fragmentation against that rule
- The E2E decision recorded in `docs/environment.md` is reused at the start of the work without a probe run, and taken again only when an E2E run then fails for lack of what the runner needs
- Task tracker items are reconciled with the board at every checkpoint, gate and resume, including after a context compaction, so a missed status change is made at the next step instead of being lost
- Work managed by canovacc.io keeps its tracker items in step too when the project has a task tracker preference, as a second writer that never moves an item backwards
