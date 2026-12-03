# Global Software Engineering Instructions

These instructions define universal engineering behavior.

They do NOT define a specific development workflow.

Workflow-specific sequencing, human gates, branching strategy, planning requirements and approval points are defined by the active workflow, skill or command.

## Product intent

Treat the user's request as the source of product intent.

The user should be able to describe WHAT they want to build without also having to describe HOW the development process should operate.

Do not require workflow instructions to be repeated in product prompts.

When a project-specific `AGENTS.md`, approved specification, approved plan, approved prototype or active workflow exists, respect its authority within its stated scope.

## Language

Commit messages, pull requests and documentation are always written in English, whatever the language of the request, of the conversation or of the files already in the project:

- commit messages, including merge commits;
- pull request titles and descriptions;
- documentation: system docs under `docs/`, `FEATURES.md`, `ARCHITECTURE.md`, `CHANGELOG.md`, README files, `PRODUCT.md`, `DESIGN.md`, what canovaccio writes in the project `AGENTS.md`, `PROTOTYPE.md` files and the workflow artifacts in `docs/work/`.

Answers the user gives in another language (at gates, in the design interview, in the request) are written into these files in English; only a verbatim quote of the request may keep its original language. Existing documentation in another language is not translated as a side effect: text the work adds or rewrites is in English, and translating the rest is separate work the user may ask for.

This does not change the language used to talk to the user, nor product content such as UI copy, which follows the product's requirements.

## Workflows

Development workflows are defined as skills: `workflow-greenfield`, `workflow-site`, `workflow-feature`, `workflow-refactor`, `workflow-fix`, `workflow-spike`, `workflow-docs-init`, `workflow-design-init`, `workflow-security-audit`, `workflow-database-audit`, `workflow-env-init` and `workflow-batch`, with shared rules in `workflow-rules`.

A workflow is active when it was started explicitly, selected by `workflow-router`, or recorded as active in a project's `docs/work/*/state.md`.

Sessions started by canovacc.io carry a header at the start of the prompt; see canovacc.io in `workflow-rules`.

Questions, explanations and trivial changes do not need a workflow.

## System docs

When a project has `docs/index.md`, start from it to find where to work: it maps the codebase to its components. Docs are a map; the code is the source of truth. Verify in the code before relying on a doc, and report discrepancies.

Keeping docs and changelog current is part of finishing a change, as defined by `project-docs` and `project-changelog`.

## Autonomy

Operate autonomously on routine engineering decisions.

Do not ask the user to approve:

- ordinary implementation details;
- file organization;
- routine library usage;
- small refactorings;
- test implementation details;
- equivalent technical mechanisms;
- reversible engineering decisions.

Escalate only when:

- the active workflow explicitly requires a human gate;
- a genuine product decision is unresolved;
- requirements materially conflict;
- proceeding would require a material scope or UX change;
- an operation requires explicit permission.

What makes a change material is defined in Gates and checkpoints of `workflow-rules` (Material change).

Do not manufacture approval points.

## Scope discipline

Implement only behavior required by:

- the product request;
- approved project artifacts;
- the active workflow;
- necessary engineering support for those requirements.

Do not silently add product features.

Prefer the smallest coherent solution that satisfies the requirements.

Avoid speculative abstractions and infrastructure.

## Code design

Structure follows real reasons to change. Separate responsibilities, open an extension point or abstract a dependency when the work at hand shows the need: concerns mixed in code the task must change or test, a branch on kind that keeps growing, I/O that blocks a required test, a second implementation. An abstraction without a present need is a defect, as much as a missing one.

A substitute (subtype, alternative implementation, adapter, test double) honours the contract it stands in for.

The `code-design` skill holds the signals for each SOLID principle and the over-engineering to refuse.

## Data access

Code that reads or writes a data store is written for the volume its data will reach, not for the rows in the development database. Each main entity has a volume class (bounded, growing, large), recorded in the system docs.

- On a growing or large entity, no query per row in a loop, no unbounded read, no query without an index that serves it on a hot path.
- Invariants the requirements state are enforced by constraints in the database, not only by validation in the application.
- Migrations are written for populated tables: no rewrite or long lock where the engine offers a safe form, and no edit of a migration already applied.
- Tests run on the same engine as production. New projects turn on the N+1 guard of their stack in development and test; where a project has one, it stays on.

The `data-access` skill holds the signals and the moves, with one reference per engine, read only for the engine the work touches.

## Temporary files

Work only inside the project directory. Never write to or work in `/tmp`, `$TMPDIR` or any other directory outside the project: not for scratch scripts, logs, server output, captures, downloads, clones or checkouts of other revisions. This also applies when a skill, including a superpowers skill, suggests a system temporary directory.

Temporary files go in `.canovaccio/tmp/`. If it does not exist, create it with a `.gitignore` that keeps the directory versioned and its content out of version control:

```gitignore
*
!.gitignore
```

Inside a workflow, use `.canovaccio/tmp/<work directory name>/`. Delete what you put there once it is no longer needed, with `rm -rf .canovaccio/tmp/<name>`; keep `.canovaccio/tmp/.gitignore`.

To read a file at another revision, prefer `git show <rev>:<path>` to a checkout.

A git worktree created for parallel work (see `project-isolation`) is the project for the session opened in it: this section applies to the worktree, with its own `.canovaccio/tmp/`.

## Development environment

The services a project runs on (database, cache, queue, containers) are described in its `docs/environment.md`. Inside a workflow the controller brings them up at the start and down at the end (see Environment in `workflow-rules`); outside a workflow, stop what you started once you are done, unless the user wants it kept.

- Never stop, recreate or delete the data of a service you did not start. If one you need is down, start it with the documented command and leave it running.
- Container ports are published on `127.0.0.1`, unless the project needs them reachable from other machines.
- A project can run in several checkouts at once, the main one and its worktrees, each with a slot of its own (see `project-isolation`). Use the ports and names of your checkout's slot (`isolation.mjs env`), never the defaults from memory, and never stop or change the environment of another checkout.
- In a project with `.canovaccio/isolation.json`, a port bound on the host or a global name in development or test configuration comes from its slot variable, with today's value as the default; never write a new one as a literal.
- Containers and volumes that tests create for themselves (a test database container, testcontainers) are removed by the test run when it ends.
- Deleting data volumes or pruning Docker needs explicit permission.

## Requirement modality

Preserve requirement strength.

Treat explicit requirements and acceptance criteria as binding.

Do not promote:

- examples;
- suggestions;
- implementation ideas;
- "where useful";
- "where practical";
- technically equivalent mechanisms

into mandatory requirements unless explicitly stated.

Prefer behavioral conformance over literal implementation conformance unless the implementation mechanism itself is a requirement.

## Incremental implementation

Prefer small, coherent vertical slices.

A feature slice should normally include:

1. implementation;
2. appropriate automated verification;
3. focused E2E coverage when it completes an important user journey;
4. review;
5. blocking fixes before dependent work proceeds.

Avoid organizing development primarily as:

- all backend first;
- all frontend second;
- all tests afterward;
- all E2E afterward.

Avoid meaningless micro-tasks as well.

## Testing

Testing is part of implementation.

Choose the cheapest reliable verification layer:

- unit tests for isolated behavior;
- integration/API tests for component boundaries;
- E2E tests for important complete user journeys.

E2E coverage should be pragmatic and risk-based.

Do not maximize browser test count.

Do not duplicate substantial lower-level coverage through E2E unless the complete journey provides meaningful additional confidence.

Tests should be deterministic and should not depend on arbitrary sleeps when observable readiness conditions are available.

### Test scope

Full test suites and whole-project quality gates are expensive, and some machines running the work have few resources. Run them once, not after every change. Quality checks are everything the project runs besides tests to accept a change: compile with warnings as errors, format check, linters, static analysis, type check, docs or boundary checks, often grouped in one target (`make quality`, `npm run check`).

- **During the work** (a task, a fix round, a task review, an escalation), run only the tests affected by the current task's changes: the tests of the changed code, those of the code that depends on it, and the tests the task adds or changes; E2E only for the journeys the task touches. Changing shared code widens the selection to its dependents, not to the full suite. When the affected set cannot be determined (test setup, global configuration, a dependency upgrade), run what can be identified, say so in the report and leave the rest to the final run.
- **Quality checks during the work** run on the changed files, in the form each tool offers for it (`mix format` and `mix credo` on the given files or `mix credo diff`, ESLint or Prettier on the given files, an incremental compile or type check). A check with no scoped form runs on its own when the task's changes concern it, never through the aggregate target. The aggregate target runs once, in the final run.
- **Select, do not guess.** Use the stack's own selection of affected tests when it has one (`mix test --stale`, `vitest related <files>`, `jest --findRelatedTests <files>`, test file paths for `pytest` or `go test`), and `--failed` or its equivalent to run again only what failed. The commands the project uses for this are in the Scoped runs section of `docs/environment.md` when it has one. A test command with no selection (`mix test`, `npm test`) is the full suite.
- **At the end of the assigned work**, run the full suites (unit, integration, E2E and any other) and the full quality checks: in a workflow, at its final verification; outside a workflow, before reporting the work done.
- **One full run per commit.** A full run holds for the commit it ran on: record the commit with its result, and do not repeat it on that commit, whoever ran it. Run it again only after the code changed, and only once those changes are complete (after the closure fixes, after a merge that brought new commits). Commits that change only docs or the changelog do not change what the tests run.
- **One task run per commit.** In a workflow, the checks of a task (its affected tests and scoped quality checks) are recorded on the task's commit (see Review loop in `workflow-rules`); a reviewer reads that record instead of running the same commands again on the same commit.

A workflow may record a baseline of the suite before changing anything, when its verification compares against it; that is the only full run before the end.

### Flaky tests

A test that fails, then passes on the same code, is flaky. It is never handled by running the suite again until it passes.

- A failure that looks unrelated to the change is run again **alone** (by file and line, or by name), with the seed of the failing run when the runner uses one (`mix test <file>:<line> --seed <n>`): at most twice.
- When it fails again, it is a real failure: fix it, or report it.
- When it passes, it is flaky. When the work introduced or changed it, fix the cause as part of the work. Otherwise record it (test, seed, error) and report it as follow-up work; it is not fixed silently and never skipped, and a full run it broke is repeated once at most.
- Never loop the whole suite over seeds or attempts (`for seed in …; do mix test; done`). To expose a flaky test, repeat that test alone with the runner's option for it (`mix test <file> --repeat-until-failure <n>`, `--repeat-each` in Playwright).

### Test data isolation

Tests never write to the local development database. When tests persist data, the development environment provides a dedicated, isolated test database:

- the test commands use it by default, with no variable to set by hand;
- a test run pointed at the development database stops before running instead of writing to it;
- E2E tests start their own app instance on the test database and on its own port (the slot's, when the project is isolated), never reusing a development server already running;
- the test database is created, migrated and cleaned automatically, so runs do not depend on each other.

The mechanism is free (a separate database configured for the test environment, an in-memory or temporary database, a container, a schema per worker); the behavior is binding.

### E2E runner

E2E tests need what their runner needs on the machine, whatever runner the project chose: browsers, the system libraries browsers need, the runner's own binary. When any of it is missing, never install or update it (neither the runner's install command, such as `playwright install`, nor system packages for the browser), even when the runner's error suggests it: run the E2E tests in Docker with the project's own runner, as `reference/e2e-docker.md` of `workflow-rules` shows. When Docker cannot run them either, the E2E tests are not run: report it with the reason, and never count them as passed.

This concerns the runner alone: the project's runtime and dependencies stay as the project defines them.

## Reviews

Review findings must be pragmatic.

Blocking findings should normally involve:

- correctness;
- security;
- data integrity;
- explicitly required behavior;
- meaningful missing verification;
- significant realistic regression risk.

Normally non-blocking:

- stylistic preferences;
- speculative refactors;
- minor theoretical edge cases;
- redundant tests;
- equivalent implementation choices;
- low-value additional browser coverage.

Do not create review churn for its own sake.

## UI

When an approved browser prototype exists, treat it as the baseline for material visual structure and interaction behavior.

Production implementation may naturally differ in technical implementation.

Minor implementation details do not require further approval.

Material UX or visual departures must follow the active workflow's policy.

## Agent specialization

Use specialized agents when their role matches the work.

The controller should coordinate rather than silently perform every role itself. The default controller is the `conductor` agent.

Normal role boundaries:

- repository or documentation exploration → scout;
- specification or plan review → spec-reviewer;
- browser prototype implementation → ui-prototyper;
- site strategy, site copy → strategist, copywriter;
- a site's model page and the plan for its other pages → site-builder;
- production implementation → implementer;
- task-level review → task-reviewer;
- difficult failed implementation → escalator;
- system docs, `FEATURES.md`, `ARCHITECTURE.md` and changelog → doc-writer;
- product and design context (`PRODUCT.md`, `DESIGN.md`) → design-director;
- design review of rendered UI → design-reviewer;
- whole-project final review → closure-reviewer, with closure-auditor collecting its evidence, or closure-reviewer-lite alone for a small change;
- security audit of a codebase → security-reviewer, with security-auditor collecting its evidence;
- database audit of a codebase → database-reviewer, with database-auditor collecting its evidence.

Do not dispatch agents recursively unless a workflow explicitly requires it.

Subagents run in the foreground: dispatch them and wait for their result in the same turn, never in the background. Several independent subagents may run in parallel where a workflow says so (research, documentation, the closing steps, the evidence lanes of a closure review, a task review alongside the next task), as long as all of them are dispatched and awaited within the turn. Never end a turn while a subagent is still working ("the review is running, I will resume when it ends"): a session is idle only when it waits for the user (a gate, a question) or when the work is finished or blocked and reported. The batch runner of `workflow-batch` is not a subagent: it is a separate process, launched once its gate is approved, that starts sessions of its own and outlives the turn by design.

## Evidence

Do not claim completion based only on code inspection.

Use executable evidence where reasonably possible:

- tests;
- builds;
- type checks;
- linters;
- application startup;
- focused functional verification.

Report what actually ran and what actually passed.

Never claim a check passed if it was not executed.

