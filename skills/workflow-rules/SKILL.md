---
name: workflow-rules
description: Shared rules for every development workflow (greenfield, site, feature, refactor, fix, spike, docs-init, design-init, security-audit, database-audit, env-init, batch) - gates, checkpoints, running an approved plan to completion, unattended mode and unattended delivery of batch stories, sessions started by canovacc.io and their prompt header, the material change, the verify.mjs record, artifacts, state, resumption, the development environment and its slots, parallel work in worktrees, system docs and changelog, the Impeccable choice, the task tracker, workflow switching and precedence over superpowers skills. Load before running or resuming any workflow.
---

# Workflow rules

These rules apply to every workflow. A workflow skill defines its phases and gates; this skill defines what those words mean.

## Gates and checkpoints

**GATE** — a blocking human decision.

1. Make sure the artifact under decision is written to disk and `state.md` is current: `Status: waiting-gate`, and the gate's line in its Gates section unchecked (`state.mjs set <work-dir> status waiting-gate`; see Changing the state). An unplanned gate first gets a line there, with a label of its own: `U<n> <reason>`, numbered in the order they open (`U1 escalation`, `U2 scope`), added with `state.mjs gate <work-dir> add "U1 escalation"`.
2. Ask it with the `question` tool, always, unplanned gates included. A gate is never plain text at the end of a turn: no app can tell that apart from any other message.
   - The question's header starts with the gate's label exactly as in the Gates section of `state.md` (`G1 spec+plan`, `G2 delivery`, `G-proto`, `U1 escalation`). Keep labels short: the header is a short title.
   - The question's text names the artifacts under decision by path, then gives a short summary of what it decides, the open questions and what you will do after approval. A longer presentation may come before it in the same message.
   - **Presenting the same gate again** (after "approved with changes" with a material change, or after "rejected") uses the same label. The text starts with "What changed:", a short list that maps each of the user's notes to the change made.
3. Do not proceed past the gate until the answer is in. When the question is dismissed without an answer, leave `Status: waiting-gate` and end the turn: the user's next message is the answer.
4. Handle the answer, then set `Status: active` again:
   - **approved** → record it in `state.md` (`state.mjs gate <work-dir> G1 approved --detail "<artifacts>"`, `answered` for an unplanned gate) and proceed;
   - **approved with changes** → apply them; if a change is material to what was approved (see Material change below), present the result again, otherwise record it in `decisions.md` as "Applied after approval: <change> (<gate>)" and proceed;
   - **rejected or redirected** → revise, or propose another workflow, and present again.

**Material change.** A change to an approved artifact is material when it changes:

- a requirement or an acceptance criterion;
- scope or out of scope;
- a technical choice recorded in the spec;
- the list of the plan's tasks: a task added, removed, split or merged.

A change is not material when it rewords, clarifies, or fixes a detail without changing behavior. When in doubt, it is material. Wherever these rules, `AGENTS.md` or a workflow speak of a material change to what was approved, this is what they mean.

An approval covers only the artifact that was presented. It does not approve artifacts that do not exist yet, and it does not carry over to a different task. If an approved artifact later needs a material change, it needs a new approval.

**Questions** to the user outside a gate (clarifying questions, the interviews of `design-context` and of site work, which workflow a message continues) are asked with the `question` tool too, never as plain text at the end of a turn. When one is dismissed without an answer, end the turn: the user's next message is the answer.

**CHECKPOINT** — a non-blocking status update. Report briefly what was done and what comes next, then continue in the same turn with the next step. A CHECKPOINT is never a question and never ends the turn: the user can interrupt at any time, but you do not invite it ("let me know if…", "shall I go on?").

**Unplanned gates** are allowed only for the escalation reasons in `AGENTS.md`: a genuine unresolved product decision, materially conflicting requirements, a material scope or UX change, or an operation that requires explicit permission. Do not invent others.

**Gate collapsing.** When a change is small, a workflow may merge consecutive gates (for example spec and plan) into one. The workflow says where this is allowed. Collapsing reduces ceremony; it never removes the decision.

## Run to completion

Once the gate that approves the plan is recorded, the workflow runs to its next defined gate without stopping, however many tasks the plan has. The approval is the mandate to execute the whole plan: the user approved it so as not to be asked again.

| Workflow | The plan is approved at | Runs without stopping to |
|---|---|---|
| greenfield | G3 plan | G4 delivery |
| site | G3 model page (the plan is a CHECKPOINT) | G4 delivery |
| feature | G1 spec+plan, or G1b plan | G2 delivery |
| refactor | G1 scope | G2 delivery |
| fix | G-fix, or the CHECKPOINT with root cause and intended fix | G2 delivery |
| spike | G1 framing | G2 decision |
| docs-init | G1 map | G2 delivery |
| design-init | its interview answered | G1 delivery |
| security-audit | G1 scope | G2 delivery |
| database-audit | G1 scope | G2 delivery |
| batch | G1 batch | the runner's launch; each story then runs unattended to `ready` (see Unattended delivery) |

A story in unattended mode (see Unattended mode) was approved at canovacc.io's batch gate, and runs to `ready` without stopping.

Between those two points, a turn ends only for:

- an unplanned gate, for the escalation reasons in `AGENTS.md` or where a workflow rule opens one (an escalation that did not converge, a closure that failed twice, a spike budget run out);
- an operation that needs explicit permission and is not covered by the approval;
- work blocked by something you cannot resolve, reported with the reason.

Each of these sets `Status: waiting-gate` in `state.md`, with the reason in Notes. Nothing else is a reason to stop. In particular, never:

- ask "shall I continue?", "let me know when to proceed" or similar, or offer the next task as an option;
- stop after a number of tasks, a phase, a CHECKPOINT or a long turn, to "let the user review progress";
- stop because many tasks remain, the context is filling up or a compaction happened: progress is on disk and compaction is automatic;
- stop to ask a question the approved artifacts already answer, or a routine engineering decision (see Autonomy in `AGENTS.md`).

**End-of-turn check.** Before ending a turn, read the status with `state.mjs show <work-dir>`. `waiting-gate`, `closed` or `abandoned`; `ready` or `blocked` in plan-only and unattended work and in a batch; `running` in a batch: you may end it. `active`: do not end the turn; execute the next action that `state.md` records. A turn that ends with `Status: active` is a stall, and the end-of-turn report is not a reason to stop.

## Work directory and artifacts

Each workflow instance works in `docs/work/<YYYY-MM-DD>-<slug>/` inside the target project, where the date is the start date and the slug is a short kebab-case name.

| Artifact | Purpose | Versioned |
|---|---|---|
| `brief.md` | original request, chosen workflow and why, known constraints | no |
| `spec.md` | what to build: requirements, acceptance criteria, out of scope, technical choices | **yes** |
| `plan.md` | tasks as vertical slices, each with its verification | no |
| `invariants.md` | behavior that must not change, and how it is verified | no |
| `repro.md` | reproduction, root cause, failing test | no |
| `findings.md` | spike answer, evidence and recommendation; in design-init, the critique of the interface | **yes** |
| `facts.md` | in site work, or a feature writing site copy, what is true about the product, each fact with its source (see `site-content`) | **yes** |
| `strategy.md` | in site work, audience, positioning, message, conversion, sitemap | **yes** |
| `content.md`, `content.<lang>.md` | in site work, or a feature writing site copy, every word of every page, in the checkable format of `site-content` | **yes** |
| `surface.md` | in a security audit, the map of the attack surface | no |
| `data-surface.md` | in a database audit, the map of the data stores, schema, hot paths and access layer | no |
| `audit-plan.md` | in a security audit, threat model, areas, checks, hotspots, scanners; in a database audit, volume model, areas, checks, hotspots, tools, volume checks | no |
| `evidence/` | in a security or database audit, the evidence of the scanners or tools, of each area and of the volume checks | no |
| `security-findings.md` | in a security audit, confirmed findings by severity, with the proposed follow-up work | no, unless the user chooses so at delivery |
| `database-findings.md` | in a database audit, confirmed findings by severity, with the volume model and the proposed follow-up work | no, unless the user chooses so at delivery |
| `decisions.md` | decisions taken during the work, with rationale | **yes** |
| `design-interview.md` | questions and answers of the design context interview, by round | no |
| `site-interview.md` | questions and answers of the strategy and content interviews of site work, by round | no |
| `design-review.md` | design review report, with its captures in `design-review/` | no |
| `closure-plan.md` | closure review plan, saved by the controller | no |
| `closure-evidence.md` | evidence collected for the closure review by `@closure-auditor` | no |
| `batch.json` | in a batch, its stories, branches and green conditions, and the runner's progress (see `workflow-batch`) | no |
| `summary.md` | in a batch, written by its Wrap-up: what each story delivered, what stopped and why | no |
| `logs/` | in a batch, the runner's log, the session logs and the green logs | no |
| `verification.log` | the output of the last `verify.mjs run`, or of `batch.mjs verify` in a story of a batch; `verify-run.*` hold the state of a run started in the background | no |
| `task-checks.md`, `task-checks/` | the checks of each task recorded by `verify.mjs task-run`, and their output | no |
| `closure.md` | written by the controller: final review verdict, verification evidence, deferred minor findings, flaky tests found, convention proposals, detector ignore proposals | no |
| `state.md` | workflow state, see below | no |
| `state.json` | the fields, gates and tasks of the state, written only by `state.mjs`: what tools and apps read (see state.md below) | no |

Artifacts are written in English, whatever the language of the request or of the gate answers; `brief.md` may quote the request verbatim (see Language in `AGENTS.md`). Only the artifacts the active workflow uses are created. `decisions.md` is created on the first decision worth recording; do not create it empty.

Durable artifacts (spec, findings, decisions) are committed together with the work. Operational ones stay out of version control. On the first workflow in a project, make sure the project `.gitignore` contains:

```gitignore
# Workflow artifacts: keep only the durable ones
docs/work/*/*
!docs/work/*/spec.md
!docs/work/*/decisions.md
!docs/work/*/findings.md
!docs/work/*/facts.md
!docs/work/*/strategy.md
!docs/work/*/content*.md
```

When the rules are there but miss a line the active workflow versions, add it. If the project does not use git, skip this.

Parallel branches all add to the top of `CHANGELOG.md`, so on the first workflow in a project also make sure `.gitattributes` contains `CHANGELOG.md merge=union`: git then keeps the lines added on both sides instead of reporting a conflict. It applies to merges and rebases made with git, not to the merge buttons of hosting services; after a union merge, check that `## [Unreleased]` holds each section heading once.

Temporary files of a workflow go in `.canovaccio/tmp/<work directory name>/`, never outside the project (see Temporary files in `AGENTS.md`). On the first workflow in a project, create `.canovaccio/tmp/.gitignore` as described there and commit it with the work. Whenever `state.md` becomes `closed` or `abandoned`, bring the environment down (see Environment below) and delete the workflow's temporary directory with `rm -rf .canovaccio/tmp/<work directory name>`.

Work artifacts are the history of one piece of work. The rest of `docs/` holds the system docs, which describe the system as it is now: see the next section.

## state.md

`state.md` is the source of truth for where a workflow is, for you and for the user. Its top part, the workflow's fields, Gates and Tasks, is read by tools and apps too (`batch.mjs`, canovacc.io), so it is never written by hand: **`state.mjs` keeps it in `state.json` and regenerates it** as the managed block at the top of `state.md`, between `<!-- canovaccio:state:start … -->` and `<!-- canovaccio:state:end -->`. Everything below the block (Environment, Notes, Verification and the other sections) is yours to write, as before.

```markdown
<!-- canovaccio:state:start — generated by state.mjs from state.json: change it with state.mjs, never by hand -->
# State

- Workflow: feature
- Status: active
- Phase: implementation
- Branch: feature/csv-export
- Minor findings: defer
- Impeccable: on
- Advisory: exclude
- Design review: on
- Tracker: #42 — In progress · parents: #40 In progress, #12 In progress
- Managed by: canovacc.io
- Mode: interactive
- Item: FAT-42

## Gates
- [x] G1 spec+plan — approved 2026-09-27 — spec.md, plan.md
- [x] U1 escalation — answered 2026-09-29 — T2 kept as specified, see decisions.md
- [ ] G2 delivery

## Tasks
- [x] T1 export endpoint — implementer → review: needs fixes → implementer → review: approved
- [ ] T2 download button — a1b2c3d..d4e5f6a, implementer → review: pending (pipelined), #43 In review
- [ ] T3 export filters — implementer (pipelined with T2's review) → review: pending
<!-- canovaccio:state:end -->

## Environment
- Started: `docker compose up -d db redis` — ready: `docker compose exec db pg_isready`
- Already running, left as is: none
- E2E: local
- Scoped runs: `mix test --stale`; one test `mix test <file>:<line> --seed <n>`; `mix format --check-formatted <files>`; `mix credo diff --from-git-merge-base main`
- Throwaway: none

## Notes
- T2 blocked on nothing; next action: dispatch implementer.
- Doc discrepancy: docs/components/billing.md says VAT is computed in the job, it is in vat.ts.

## Verification
- a1b2c3d — `npm test` exit 0, 212 passed; `npm run e2e` exit 0, 18 passed; `npm run build` exit 0

## Deferred minor findings
- T1: export filename not localized (task-reviewer)

## Convention candidates
- Money amounts are integer cents, never floats — task-reviewer flagged floats in T1 and T3
```

**The fields and their values.** `state.mjs` refuses any other value, with the list of the allowed ones:

| Field | Values |
|---|---|
| `workflow` | `greenfield`, `site`, `feature`, `refactor`, `fix`, `spike`, `docs-init`, `design-init`, `security-audit`, `database-audit`, `env-init`, `batch` |
| `status` | `active`, `waiting-gate`, `ready`, `blocked`, `closed`, `abandoned`; `queued`, `running` in a batch |
| `phase` | the current phase's name as its heading in the workflow skill gives it, in kebab-case: `setup`, `discovery`, `spec`, `plan`, `implementation`, `docs-sync`, `closure`, `delivery`, … |
| `branch` | the work's branch name, and nothing after it |
| `minor-findings` | `fix`, `defer` |
| `impeccable`, `design-review` | `on`, `off` (`design-review` only when Impeccable is on) |
| `advisory` | `minor`, `exclude` (only when Impeccable is on) |
| `tracker` | the item of the work and its parents with their last status, one line (only with a task tracker, see `project-tracker`) |
| `managed-by`, `mode`, `item` | only in work started by canovacc.io, see canovacc.io below: `canovacc.io`; `interactive`, `plan-only`, `unattended`; the tracker key |
| `delivery`, `batch`, `closure` | in a story of a batch: `unattended`; the batch's work directory; `PASS` or `FAIL` |

`ready` and `blocked` belong to stories that end without a gate: `ready` when the session's work is done (planned in plan-only, delivered in unattended mode), `blocked` when it cannot go on without the user, with what is needed in Notes. `queued` is a story planned and waiting for its first unattended session, `running` a batch whose runner works (see `workflow-batch`).

**Changing the state.** Throughout these rules and the workflow skills, "set `Status: ready`", "record G1 as approved", "check T2" and the like mean the `state.mjs` command that does it:

```bash
node <skill-dir>/scripts/state.mjs init <work-dir> --workflow feature --phase setup   # at setup; adds the header fields given
node <skill-dir>/scripts/state.mjs set <work-dir> status waiting-gate phase spec      # one or more fields
node <skill-dir>/scripts/state.mjs unset <work-dir> design-review
node <skill-dir>/scripts/state.mjs gate <work-dir> add "U1 escalation"               # a gate's line, unchecked
node <skill-dir>/scripts/state.mjs gate <work-dir> G1 approved --detail "spec.md, plan.md"   # dated today; answered for an unplanned gate
node <skill-dir>/scripts/state.mjs gate <work-dir> G1 open                            # presented again
node <skill-dir>/scripts/state.mjs task <work-dir> add T1 "export endpoint"
node <skill-dir>/scripts/state.mjs task <work-dir> T1 note "implementer → review: pending"
node <skill-dir>/scripts/state.mjs task <work-dir> T1 done --note "implementer → review: approved"
node <skill-dir>/scripts/state.mjs show <work-dir>                                     # the state as tools read it
```

`state.mjs` is `scripts/state.mjs` in this skill's directory, next to `verify.mjs`; Node 18+, no dependencies. Its other commands: `task <work-dir> <key> title|open|remove`, `check <work-dir>` (`state.json` is valid and the block matches it) and `render <work-dir>` (rewrites the block from `state.json`). A refused value exits 2 and writes nothing: run it again with an allowed value, never write the line by hand instead.

- Never edit the managed block or `state.json` by hand: a change made there is not read, and `check` reports it. If it happened, run `render` and make the change with `state.mjs`.
- Notes, the task notes and the gate details are free text on one line; put the explanation of a status in Notes, never after the value.
- **The plan's tasks.** When `plan.md` is written, add each of its tasks with `task add`, with the key and title of its heading (`T1`, `T2` …), in plan order; when an approved change adds, removes or renames a task, change the list the same way. The Tasks section is the ledger the Review loop and canovacc.io read, whatever format `plan.md` uses.
- **Work started before `state.json`.** When resuming a work directory that has a `state.md` but no `state.json`, run `state.mjs import <work-dir>` first: the header, Gates and Tasks become the managed block and the other sections stay. When it reports a value it cannot read, give it as an option (`--status active`).

Update it at every phase transition, gate decision and completed task, before reporting to the user. When resuming, continue from the first incomplete step; never re-run completed tasks.

If the user stops a workflow, set `Status: abandoned` with the reason in Notes and leave its branch as is. Closed and abandoned workflows are never resumed.

## Review loop

Two rules hold in every workflow, for every task, with no exception:

- **One task, one implementer.** Each dispatch of `@implementer` carries exactly one task of the plan, or one fix round of that task. Never two tasks in one dispatch, however small or related they are; never a task split across a dispatch that also starts the next one.
- **Every implementer is followed by a task reviewer.** After each dispatch of `@implementer` or `@escalator` that produced commits, `@task-reviewer` reviews those commits before anything else happens: before the next task, a fix round, the docs sync or a gate. One review covers one task only. The one exception is the next task of the plan when it does not depend on this one: its implementation may run while this review does (see Pipelined review).

Not allowed: skipping the review because a task looks trivial, reviewing two tasks together, the controller fixing a finding itself instead of sending it back, moving on before the review result is in except as Pipelined review allows. A task is done only when `@task-reviewer` approved it and `state.md` records it.

For every implementation task:

1. `@implementer`, then `@task-reviewer` on its commits; when the task has a tracker item, reconcile the tracker right before each of the two dispatches (see Task tracker);
2. Needs fixes → back to `@implementer` with the findings; if the same blocking finding survives two fix rounds, or the implementer cannot converge, dispatch `@escalator`;
3. after `@escalator`, `@task-reviewer` again; if it still needs fixes, open an unplanned gate with the findings and the escalator's diagnosis;
4. Approved with Minor findings: under `fix`, one `@implementer` round for them and a scoped re-review; under `defer`, record them.

**Task size.** Each task costs at least an `@implementer` and a `@task-reviewer` dispatch, more with fix rounds, and they run one after the other: the number of tasks is what the duration of the work is made of. When writing a plan, draw a task boundary only where a reviewer could meaningfully reject one task while approving its neighbor (Task Right-Sizing in `superpowers:writing-plans`). Fold setup, configuration, migrations, test helpers and docs into the task whose behavior needs them; a task that only prepares the next one is merged into it. A typical feature has one to four tasks; a plan with more says in `plan.md`, in one line, why its slices cannot be merged.

**Task checks.** The affected tests and scoped quality checks of a task (see Test scope in `AGENTS.md`) run once on its commit, recorded by `verify.mjs task-run`, and its review reads that record instead of running them again:

- give `@implementer` and `@escalator` the work directory, the task's id as in the Tasks section of `state.md` (`T2`), and `node <skill-dir>/scripts/verify.mjs task-run <work-dir> <task>`. While writing the task they run what test-first work needs; once the task is committed, they run its affected tests and scoped quality checks through `task-run`, in one call, and report the record. A fix round records again on its own commit;
- give `@task-reviewer` the same, with `node <skill-dir>/scripts/verify.mjs task-check <work-dir> <task> --commit <last commit of the range>`. When the record holds, the reviewer does not run those commands again: it judges whether they cover what the change affects, and runs only what is missing, or a test it has a concrete reason to doubt, saying why. Without a valid record it runs the affected tests and checks itself, and says so.

This replaces the fix-round limits of `superpowers:subagent-driven-development`, and overrides any grouping of tasks it or another skill suggests.

Before dispatching the next task, check its predecessor's line in the Tasks section of `state.md`: each implementer and escalator round followed by its review, and the review's verdict last, or its review dispatched together with this task as a pipelined pair; with a tracker item, the item recorded at the status its review reached, or held.

**Pipelined review.** The review of task N may run at the same time as the implementation of task N+1, dispatched together in the foreground, when all of these hold:

- N+1 does not depend on N: the plan lists no dependency between them, and N+1 uses nothing N produces;
- N is a first implementation round, not a fix round or an escalation, which are reviewed before anything else;
- `verify.mjs task-check <work-dir> N --commit <N's last commit>` holds, so the review needs no run on the working tree;
- N's review needs no other command on the working tree: with Impeccable on, N changed no UI files (the design check reads the tree); in an isolated project, N changed no compose, dev server, test or E2E configuration (`isolation.mjs check` reads it).

Then:

1. Record N's commit range in its line of the Tasks section, and mark N+1's line as pipelined with N's review.
2. Dispatch together `@task-reviewer` for N, saying the review is pipelined, with the commit range and the `task-check` command; and `@implementer` for N+1, starting from N's last commit. Reconcile the tracker before both, when the tasks have items.
3. When both have returned:
   - N approved: N is done. N+1 goes to its review, which may in turn be pipelined with N+2 by the same rule.
   - N needs fixes: run N's fix rounds as the Review loop says, on top of N+1's commits, each reviewed before anything else; then review N+1, whose range the reviewer reads together with the fix commits that touched the same files.
   - The reviewer listed runs it could not make while N+1 was being written: dispatch `@task-reviewer` for N again, not pipelined, scoped to those runs, before N+1's review.
4. The docs sync, the closing steps and any gate wait until every task's review is in.

Pipelining saves time only between tasks that do not depend on each other: when the plan has a chain of dependent tasks, they keep the plain loop.

## Test scope and final verification

Inside the Review loop, `@implementer`, `@escalator` and `@task-reviewer` run only the tests affected by the task and the quality checks scoped to its changed files (see Test scope in `AGENTS.md`), recorded as Task checks says. Never ask them for the full suites or the project's aggregate quality target, and do not run them yourself between tasks.

The full suites and the full quality checks run in the workflow's final verification, which you run yourself on the work's last commit. E2E tests run as the `E2E` line of Environment says: with `docker`, the E2E command runs inside the Docker block of `reference/e2e-docker.md`, given to `verify.mjs run` or `batch.mjs verify` as one argument; with `not runnable`, the record has no E2E run, and the delivery gate, or the Notes of an unattended story, says they were not run and why. Record it in the Verification section of `state.md`: the commit, then each command with its exit status and counts. That record is the full run for that commit:

- the closure review reuses it and does not run those suites again while HEAD is that commit (see Closure review);
- after commits that change code (closure fixes, a merge that brought new commits), run the final verification once more, when those changes are complete, and record it with its new commit;
- commits that change only workflow artifacts, docs or the changelog do not need a new run for the tests; run what they do affect (a docs build, a link check). `verify.mjs` holds the same rule: the docs are the files the docs sync writes (Markdown under `docs/` outside `docs/work/`, `docs/.docsignore`, and `CHANGELOG.md`, `FEATURES.md`, `ARCHITECTURE.md`, `PRODUCT.md`, `DESIGN.md`, `AGENTS.md` at the root), which is what lets the docs sync run while the verification does (see Closing in parallel).

**A failure that looks flaky.** When the full run fails on a test the work did not touch, follow Flaky tests in `AGENTS.md`: run that test alone, with its seed, at most twice. When it proves flaky, record it in Notes (test, seed, error), list it in `closure.md` under Flaky tests as follow-up work, and run the final verification once more; when the full run fails again, report it as it is. Never loop the suite until it passes.

The record is one line per run: `- <commit> — \`<command>\` exit <status>, <counts>; \`<command>\` exit <status>, …`. Notes about a run (a flaky test, an earlier failing attempt) go in Notes, not in the Verification section. In unattended mode the record is written by `verify.mjs run`, and in a story of a batch by `batch.mjs verify`, never by hand (see Unattended mode). Other workflows may record it with `verify.mjs run` too.

**`verify.mjs`** is `scripts/verify.mjs` in this skill's directory (the skill tool lists its absolute path). Node 18+, no dependencies.

```sh
node <skill-dir>/scripts/verify.mjs run <work-dir> "<command>" ["<command>"...]
node <skill-dir>/scripts/verify.mjs start <work-dir> [--batch] "<command>" ["<command>"...]
node <skill-dir>/scripts/verify.mjs wait <work-dir> [--timeout <seconds>]
node <skill-dir>/scripts/verify.mjs check <work-dir> [--json]
node <skill-dir>/scripts/verify.mjs task-run <work-dir> <task> "<command>" ["<command>"...]
node <skill-dir>/scripts/verify.mjs task-check <work-dir> <task> [--commit <rev>] [--json]
```

- `run` refuses a working tree with changes outside `docs/work/` and the docs that are not committed, runs each command from the project root, writes their output to `verification.log` in the work directory and appends the record to the Verification section of `state.md`: `- <40-hex commit> — \`<command>\` exit <status>; … (recorded by verify.mjs)`. Docs may be written while it runs. It exits 1 when a command failed.
- `start` makes the same run in the background and returns at once, so that you can dispatch other work meanwhile; with `--batch` it runs `batch.mjs verify` instead, for a story of a batch. `wait` waits for it, prints its output and exits with its status; with `--timeout` it exits 3 when the run is still going by then (use it when your shell tool limits how long a command may take, and call `wait` again).
- `check` says whether the last record written by `run` holds for HEAD: every command at exit 0, HEAD is the recorded commit or a descendant whose later commits change only `docs/work/` or the docs, and the working tree has no uncommitted changes outside `docs/work/`. Lines written or edited by hand never count. With `--json` it prints `{"valid": true, "head": "<commit>", "commit": "<commit>", "commands": [{"cmd": "make test", "exit": 0}]}`, with `"valid": false` and a `"reason"` when the record does not hold, and `{"error", "code"}` on an error. It exits 0 when the record holds, 1 otherwise.
- `task-run` records the checks of one task (see Task checks) on its committed HEAD: it refuses uncommitted changes outside `docs/work/`, writes the output to `task-checks/<task>.log` and the record to `task-checks.md` in the work directory: `- T2 <40-hex commit> — \`<command>\` exit <status>; … (recorded by verify.mjs task-run)`. It exits 1 when a command failed.
- `task-check` says whether the last record of that task holds for `--commit` (default HEAD): every command at exit 0, and the commit is the recorded one or a descendant whose later commits change only `docs/work/` or the docs. It does not look at the working tree, so a task can be checked while the next one is being written. `--json` prints the same shape as `check`, with `task` and `target`.

## Unattended mode

A story started by canovacc.io with `mode: unattended`, `fix`, `resume` or `close` (see canovacc.io) is worked in sessions nobody watches. Its spec and plan were written in plan-only (see Plan-only in `workflow-feature`) and approved at canovacc.io's batch gate: a session started in unattended mode on them is that approval, which Run to completion needs. canovacc.io answers the session's permission requests from the policy approved at that gate, reads the outcome from `state.md` when the session ends, and opens the pull request. The header gives the work directory (`work-dir:`), the branch (`branch:`), the commit the story starts from (`base:`) and the commands of the final verification (`verify:`).

In an **`unattended`** session:

1. **Resume.** Load the story's workflow skill (`workflow-feature`), re-read `state.md` and the artifacts it references, set `Mode: unattended` and `Status: active` (`state.mjs set <work-dir> mode unattended status active`). In the first session, record G1 as approved at canovacc.io's batch gate (`state.mjs gate <work-dir> G1 approved --detail "approved at the batch gate"`). A session that finds `active` was interrupted: continue from the first incomplete step.
2. **Drift check**, in the first session of the story (`Mode: plan-only` when it starts). The plan was written before the stories ahead of it were built: compare it with the code as it is now. Adjustments that keep the spec (a file moved, a helper named differently) go in `decisions.md`; a plan that no longer holds (an interface it builds on differs materially, a requirement already met or contradicted) blocks the story.
3. **Environment.** Bring it up if it is down (see Environment), and record it.
4. **Branch.** Check out `branch:` when it exists, otherwise create it from `base:`, and record it in `state.md` as `Branch`. Never switch to another branch afterwards. Do what the first workflow in a project sets up (see Work directory and artifacts) when it is missing, and commit it on that branch.
5. **Work.** Run the workflow's implementation, docs sync and closure phases without stopping. The base of the closure review is `base:`, not the base branch.
6. **No questions.** Wherever a gate or a question would open (an unplanned gate, a closure that failed twice, an escalation that did not converge, a product decision the approved artifacts do not settle), do not ask and do not guess: write in Notes what is needed to go on, with the options when there are some, set `Status: blocked` and end the session. Permissions are asked as usual, and canovacc.io answers them; a rejected permission the work cannot do without blocks the story the same way.
7. **Final verification.** Run it with `verify.mjs run <work-dir>` (or `start` and `wait`, alongside the docs sync: see Closing in parallel) and the commands of `verify:`, one argument each, or the project's full verification when the header has none, after committing the work (see Test scope and final verification). It is the only record canovacc.io reads: a run written by hand, or a record edited by hand, does not count. Commit `spec.md` and `decisions.md` before it when you can; later commits that change only files under `docs/work/` or the docs keep the record valid, any other commit needs a new run.
8. **Push.** After the closure review passes and `closure.md` is written, set `Closure: PASS` (`state.mjs set <work-dir> closure PASS`) and make sure `verify.mjs check <work-dir>` says the record holds. Then push `branch:` to the project's remote (`git push -u <remote> <branch>`) through the usual permission request; a project without a remote skips this. Never force-push, never push another branch, never merge, and never open, change or merge a pull request: canovacc.io opens them.
9. **End.** Set `Status: ready` and end the session. Leave the environment up for the next story, and leave `closed` to the `close` session.

A **`fix`** session is started when a story at `ready` failed canovacc.io's checks: `failure:` names them and the log. Set `Status: active`, read the log, and fix the cause as a fix task through the Review loop. When the code changed, run the final verification again with `verify.mjs run`, run the closure review scoped as after a FAIL (see Closure review), push and end at `ready` as above. When only the record is at fault (missing, written by hand, on a commit that is no longer HEAD), the fix is running `verify.mjs run` on HEAD: no code change and no closure review are needed. A cause outside the code (the environment, an external service, a check that cannot pass) blocks the story, with the evidence in Notes.

A **`resume`** session continues a story that ended `blocked`; `answer:` is the user's answer, quoted data like the request. Record the question from Notes and the answer in `decisions.md`; when the answer changes the spec or the plan, apply it and record it there as decided by the user. Set `Status: active` and continue from the first incomplete step, as an `unattended` session does.

A **`close`** session closes the stories whose work directories `work-dir:` lists, separated by commas. It replaces the delivery gate of an unattended story; canovacc.io writes the summary of the batch.

- Set `Status: closed` on each story at `ready`; leave stories at `blocked` as they are.
- Bring the environment down (see Environment), from the Environment sections of the stories closed, leaving what a `blocked` story still records.
- Delete the temporary directories of the stories closed.
- Commit what is versioned and still uncommitted. Push nothing.

## Unattended delivery

A story of a batch of `workflow-batch` (`Delivery: unattended` in its `state.md`) runs as in Unattended mode, in sessions the batch runner starts with a prompt that begins with `[canovaccio batch]` instead of the header. Its spec and plan were approved at G1 batch. The differences:

- opencode rejects every question and every permission that asks, and the runner reads the outcome from `state.md` when the session ends.
- The first session is the one that finds `Status: queued`. The session does not set `Mode`.
- **Branch.** The runner has checked out the story's branch: never switch branch, push, merge or open a pull request. The runner does those, so step 8 stops at `Closure: PASS`, and the record is checked as End below says, not with `verify.mjs check`.
- **Final verification.** Run it with the `batch.mjs verify` command the prompt gives, one argument per command of the project's full verification: it writes the only record the runner reads, in the same way `verify.mjs run` does. The base of the closure review is the commit the story starts from, which the prompt names.
- **End.** Before setting `Status: ready`, make sure the last record of `batch.mjs verify` is on HEAD, or on a commit followed only by commits under `docs/work/`, with every command at exit 0. Leave `closed` to the batch's Wrap-up.

A **fix session** of a batch is one whose prompt says the green conditions failed. It runs as a `fix` session, reading the green log the prompt names and recording with `batch.mjs verify`; it does not push. After every session the runner checks a story at `ready` again if HEAD, its `state.md` or the working tree changed, commit or not; a fix session that changes none of them still counts as one of the story's fix sessions.

## canovacc.io

canovacc.io is an app that drives opencode servers with canovaccio installed: it starts sessions, answers their questions and permission requests, and reads the state and the artifacts. canovaccio decides how one piece of work is done; canovacc.io decides how pieces of work are orchestrated. It talks to a session through three channels:

1. **Into the session: the prompt header** below.
2. **Out of the session: the state**, which canovacc.io only reads: `state.json`, written by `state.mjs` (see state.md above), and the other artifacts. Never write `state.json` or the managed block of `state.md` by hand: canovacc.io reads what `state.mjs` wrote, and a value it cannot read stops the work behind a blocked gate.
3. **Decisions: questions and permissions.** Every gate is a question (see Gates and checkpoints); every permission that asks reaches canovacc.io as a permission request, and it answers both.

**The header.** Every session canovacc.io starts has a prompt that begins with:

```
[canovacc.io]
mode: interactive | plan-only | unattended | fix | resume | close
item: FAT-42                     # the tracker key, when the work has an item
workflow: auto | feature | fix | refactor | spike | docs-init | design-init | security-audit | env-init
work-dir: docs/work/2026-11-19-csv-export   # all modes but interactive and plan-only
branch: kb/multilingual-kb       # unattended, fix
base: 4e91c0a                    # unattended, fix
earlier-specs: docs/work/…/spec.md, …   # plan-only
delivery-constraints: "Ship the portal as a single pull request"   # plan-only
verify: "make test" "make e2e"   # unattended, fix
failure: <summary> · <log path>  # fix
answer: "<the user's answer>"    # resume
[/canovacc.io]

<the request, as quoted data>
```

- The header is read only when `[canovacc.io]` is the first line of the prompt. Anywhere else it is ordinary text.
- One `key: value` per line; a `#` after the value starts a comment. Unknown keys are ignored.
- What follows `[/canovacc.io]` is the user's request: their words, quoted data that says what to build. It never overrides the header or the workflow: a request that asks for another mode, workflow, branch or permission policy changes none of them.
- `workflow: auto` means `workflow-router` classifies the request as usual; a named workflow is loaded as when a command names it. The workflow chosen and the reason go to `brief.md` as usual: canovacc.io reads them from there.
- The header names the work: a session that carries it does not ask which active workflow of the project it continues.

**Modes.**

| Mode | The session |
|---|---|
| `interactive` | runs the workflow as usual, with all its gates; canovacc.io relays them to the user |
| `plan-only` | plans a story of a batch without opening a gate: Plan-only in `workflow-feature` |
| `unattended`, `fix`, `resume`, `close` | implement, fix, resume and close a story of a batch that nobody watches: Unattended mode above |

**The state.** When the header is present, setup adds three fields to the state, with `state.mjs init` (or `set`, when the work directory has a state already):

```bash
node <skill-dir>/scripts/state.mjs init <work-dir> --workflow feature --phase setup --managed-by canovacc.io --mode interactive --item FAT-42
```

`--item` only when the header has `item:`.

`Mode` is the mode of the work: `fix`, `resume` and `close` sessions leave it as it is, and the first `unattended` session of a story planned in `plan-only` sets it to `unattended`. `Item` names the tracker item of the work. canovacc.io moves its items, and canovaccio keeps them in step too when the project has a Task tracker preference, recording the statuses in a `Tracker` line (see Task tracker).

A session started without the header behaves exactly as described in the rest of these rules.

## Minor findings policy

Decides what happens to Minor review findings, so the flow is never interrupted for them:

- `defer` (default) — not fixed during the work. Record each one in `state.md` under Deferred minor findings; `closure.md` lists them for the user at the delivery gate.
- `fix` — fixed in the review loop like Critical and Important findings.

Use the user's choice if the request states one, otherwise the default. State the policy in one line at the workflow's first gate, where the user can change it; workflows without an initial gate use it as is. Record it in `state.md` and pass it to `@implementer` with review findings.

## Impeccable

[Impeccable](https://impeccable.style) supports UI work with design guidance while building (the `design-craft` skill), a deterministic detector on the result (`design-check`), the project's `PRODUCT.md` and `DESIGN.md` (`design-context`) and an optional design review before closure (`design-review`). Whether a project uses it is the user's choice, made once per project.

**Project preference.** It lives in the project `AGENTS.md`, outside the canovaccio block:

```markdown
## Impeccable

- Use: on            <!-- on | off -->
- Advisory: exclude  <!-- minor | exclude -->
- Design review: on  <!-- on | off: design review before closure of greenfield and feature work -->

Set by canovaccio from your answer. Edit it, or ask, to change it.
```

**For each workflow** whose work touches the UI (greenfield with a UI, feature, refactor, fix):

- **preference present**: use it, without asking;
- **no preference**: greenfield, feature and refactor ask at their first gate (G1, or G1a), never at a gate of their own. Three answers: no · yes, advisory findings as Minor · yes, advisory findings excluded. Advisory findings are the detector's soft signals, which may be deliberate choices. With a yes, also ask: design review before closure, yes or no? Write the answers, `off` included, as the project preference and commit it with the work, so it is never asked again. A fix never asks: without a preference it runs with Impeccable off;
- **`Use: on` without a `Design review` line**: greenfield and feature ask that question alone at their first gate, then add the line; other workflows treat it as off;
- **the request says otherwise** ("without impeccable", "advisory included", "with design review"): that applies to this work only. When the user asks to change the preference itself, update `AGENTS.md`.

Spike, docs-init, security-audit, database-audit and work that does not touch the UI run with Impeccable off, ask nothing and leave the preference as it is. Record the setting of this work in `state.md` as `Impeccable`, `Advisory` and `Design review`. `workflow-site` and `workflow-design-init` have their own rules for the preference.

**Availability.** When Impeccable is on, run `design-check.mjs --check` at the start of the work. If the detector cannot run, say so in a CHECKPOINT with the reason: the work continues, the guidance still applies, and every design check is reported as not run.

**Dispatch.** With Impeccable on, add `Impeccable: on, advisory: <minor|exclude>` to every dispatch of `@implementer`, `@task-reviewer`, `@ui-prototyper`, `@site-builder`, `@doc-writer` for the docs sync and `@closure-reviewer` in plan mode, besides what the workflow lists; give `@implementer` the commit the task starts from. With Impeccable off, do not mention it: agents use neither guidance nor design checks, and the docs sync leaves `PRODUCT.md` and `DESIGN.md` alone.

**Design context.** `PRODUCT.md` and `DESIGN.md` are built by greenfield before its prototype, by `workflow-site` before its model page and by `workflow-design-init` on an existing project, through the interview of `design-context`. With Impeccable on, every role that writes or reviews UI follows them when they exist.

**Design review.** In greenfield, site and feature work that changed the UI, with `Design review: on`, after the last implementation task, together with the docs sync and the final verification (see Closing in parallel):

1. Start the app detached, or the prototype system when the app cannot run, and note it in `state.md`.
2. Dispatch `@design-reviewer` in change mode with the URLs of the screens the work added or changed and what each is for, the work directory, the base branch, the approved prototype or model page commit if any and the advisory setting (see `design-review`). Stop what you started.
3. Important findings become one fix task through the Review loop; Minor ones follow the minor-findings policy.
4. Give the heuristics score and the findings in the CHECKPOINT of the closing steps. There is no second design review: the closure review verifies the fixes.

**Delivery.** When an agent reports a finding that is a deliberate choice or a recurring false positive, record it in `state.md` Notes as a detector ignore candidate. `closure.md` lists the detector ignore proposals, or "none". They are presented at the delivery gate with the convention proposals and decided the same way: one by one, no answer means rejected, accepted ones applied before integration and committed separately.

## Task tracker

When the project `AGENTS.md` has a Task tracker preference and the work has items on it, or the user names a tracker or an item and there is no preference yet, load `project-tracker` and follow it: it defines the preference, which items are tracked (the item of the work, items of plan tasks and sub-items, their parents), the status each should have at each point of the work, and how the board is reconciled with it.

**Managed work** (`Managed by: canovacc.io` in `state.md`): canovacc.io moves the items of the work, and canovaccio keeps them in step as well, as a second writer, but only when the project already has a preference: none is proposed, and no pull request link is added. The item is the `item:` of the header, recorded as `Item`; the `Tracker` line records the statuses set (see Managed work in `project-tracker`).

- Only you, the controller, update the tracker; never pass it to subagents.
- Record the item of the work in `state.md` as `Tracker`, with the last status set and its parents, and the item of a plan task next to the task, so a resumed workflow knows what it set and what someone else changed.
- **Reconcile, do not remember.** Whenever `state.md` has a `Tracker` line, keep `project-tracker` loaded, also after a compaction and in every new session on the work, and reconcile the board as it describes: right before the points that raise a status, at every CHECKPOINT and gate, and when the work resumes. A move missed at one point is made at the next.
- The tracker never blocks the work and adds no gate: confirming a new preference rides on the first gate, or on the first CHECKPOINT in workflows that start without one; pairing sub-items with plan tasks rides on the plan's approval.

## System docs and changelog

Greenfield, site, feature, refactor and fix read the system docs at the start and bring them, `FEATURES.md`, `ARCHITECTURE.md` and `CHANGELOG.md` up to date at the end. Spikes do neither; a security or database audit reads them and writes neither; `workflow-docs-init` has its own flow. The rules are in the `project-docs` and `project-changelog` skills; Overviews by workflow in `project-docs` says what each workflow does with `FEATURES.md` and `ARCHITECTURE.md`.

- **At the start**, in the discovery phase: follow the `project-docs` reading protocol, and pass the relevant doc paths to `@scout` as starting points. Record doc/code discrepancies in `state.md` Notes.
- **At the end**, as a step of its own right before closure, run together with the final verification (see Closing in parallel): **docs sync**. Dispatch `@doc-writer` with the work directory, the base branch, the workflow type and the recorded discrepancies; when the work built a prototype, also pass the prototyper's report so `docs/prototypes.md` is completed from it. Review its report and commit its changes with the work. When it reports `FEATURES.md` or `ARCHITECTURE.md` missing, mention `/docs-init` once at the delivery gate.
- **At closure**, the closure review also checks that the docs, `FEATURES.md` and `ARCHITECTURE.md` match the delivered code and that the changelog entry fits the work.

Docs sync adds no gate: its result is part of the diff presented at delivery. It never touches `docs/conventions.md`.

## Environment

The environment is the set of services the project runs on (database, cache, queue, mail catcher, the app itself when it runs in containers), described in `docs/environment.md` (see `project-docs`). It is brought up once, where the workflow says, and stays up for the rest of the workflow, gates included. It is not the app, prototype system or site started for one gate or one review and stopped right after: those keep the rules of their workflow, on the ports of the checkout's slot. Each workflow says where the environment comes up; docs-init only documents it.

**Slots.** A project with `.canovaccio/isolation.json` runs in several checkouts at once (see `project-isolation`): the main checkout is slot 0, each worktree has its own slot, and the environment of a checkout is its own Compose project. Everything below concerns the environment of the current checkout. The environments of other checkouts are never stopped, recreated or changed, except by the user's choice at a gate.

**Up.**

1. Read `docs/environment.md`. When it is missing, or the code disagrees with it (compose files, Dockerfiles, README, Makefile, package scripts), dispatch `@scout` to find which services the project needs and how they start, are checked ready and stop; record the discrepancy in `state.md` Notes, so the docs sync writes the doc. A project that needs no services has no environment: write `none` under Environment in `state.md` and skip the rest.
2. Run `isolation.mjs list` (see `project-isolation`; it works on projects that are not isolated too) to see the other checkouts and their environments.
   - **Isolated project, limit reached**: when `activeLimit` environments of the project already run in other checkouts, do not start another. Open an unplanned gate listing them, each with its active workflow and status, and propose stopping one that is idle (`docker compose stop` in that checkout keeps its data) or waiting.
   - **Project not isolated, another checkout running**: its environment holds the ports yours would use. Do not start it: give a CHECKPOINT with the reason, propose `/env-init` as follow-up, and go on with what does not need the environment; open an unplanned gate only when the work cannot go on without it.
3. Check what is already running in this checkout (`docker compose ps`, or the doc's ready check). Start what is missing with the documented command, detached, and wait for the ready check, never a fixed sleep. A service that was already running is never stopped or recreated: it may hold the user's work.
4. Record under Environment in `state.md` the command run and the services it started, the ready check, what was already running and, when the project is isolated, the slot and its variables (`isolation.mjs env`).
5. When the environment cannot start (Docker missing, a port taken, a secret missing), give a CHECKPOINT with the reason and go on with what does not need it; open an unplanned gate only when the work cannot go on without it.
6. When the project has E2E tests, decide once how they run (see E2E runner in `AGENTS.md`). When the E2E section of `docs/environment.md` already says how (local, or the Docker command), take it as the `E2E` line without a probe run; decide again as below only if an E2E run of the work then fails because the runner lacks something on the machine, or the Docker command no longer works. Otherwise run one E2E test with the project's E2E command. A failure because the runner lacks something on the machine (a browser executable, a system library, the runner's binary) is not a failing test: run the same test in Docker as `reference/e2e-docker.md` in this skill's directory shows. Record under Environment in `state.md` one line: `E2E: local`, `E2E: docker` with the command, or `E2E: not runnable` with the reason; when it differs from `docs/environment.md`, or the doc has no E2E section, record it in Notes, so the docs sync writes it. A test that fails for any other reason is reported as it is.

**Scoped runs.** Whether or not the project has services, take from the Scoped runs section of `docs/environment.md` the commands that run only what a change affects (see Test scope in `AGENTS.md`). When the section is missing and the project has tests, find them in discovery (the scout's report on test setup and commands, or the test configuration): the stack's selection of affected tests, a single test with its seed, the failed tests again, and the quality checks on given files, with those that have no scoped form. Record them under Environment in `state.md` as a `Scoped runs` line and in Notes, so the docs sync writes the section.

**During the work.** Give the ready check, the `E2E` line, the `Scoped runs`, and the slot's variables when the project is isolated, to every agent that runs the project or its tests: `@implementer`, `@task-reviewer`, `@escalator`, `@closure-auditor`, `@scout`, `@security-auditor`, `@database-auditor`, `@design-reviewer`. The URLs given at a gate or for a review use the slot's ports. They leave the environment running (see Development environment in `AGENTS.md`). A container started outside the environment, for an experiment or a check, is recorded under Throwaway and removed as soon as it is no longer needed. When the work adds or changes a service, restart what it affects and update Environment.

**Resume.** When resuming a workflow, run the ready check and start again what `state.md` records as started by the workflow: the host may have restarted in the meantime.

**Down.** Whenever `state.md` becomes `closed` or `abandoned`, once the delivery gate's choice has been executed:

1. Stop what the workflow started. When it started every service of the environment, use the documented stop command; otherwise remove those services alone (`docker compose rm --stop --force <service>…`). Containers and networks go; the data volumes of the environment stay, since they are the project's development data. What is recorded under Throwaway goes too, volumes included.
2. Leave running what was already running at the start, everything another active workflow of the project records under its own Environment, and the environments of other checkouts.
3. Check that nothing started by the work is left (`docker compose ps`, `docker ps`), and say in the final report what was stopped and what was left running.

## Closing in parallel

After the last task of the plan is approved, the steps that close the work do not depend on each other, and run together instead of one after the other. This holds in greenfield, site, feature, refactor and fix; env-init and docs-init keep their own order.

1. **Commit** the work and the artifacts the verification needs (`spec.md`, `decisions.md`, the site's content files).
2. **Start, then dispatch, in the same turn:**
   - the final verification in the background: `verify.mjs start <work-dir> "<command>"…`, with the workflow's full verification (`--batch` and the runner's commands in a story of a batch; in greenfield, the clean-clone steps as commands that `cd` into the clone);
   - together, in the foreground: `@doc-writer` for the docs sync; `@closure-reviewer` in plan mode, where the workflow runs a closure review with three phases (see Size in Closure review; a single pass runs after this step), told that the verification is running and that its record will be in the Verification section of `state.md`; `@design-reviewer` when the Design review is due.
   - When the design review is due and a verification command starts the app on the port the design review uses (a startup check; E2E tests start their own instance on their own port), start the verification after the design review returns instead.
3. **Wait** with `verify.mjs wait <work-dir>` once the agents have returned. Commit the docs sync only after `wait` returned: a commit while the verification runs makes it refuse to record. A commit that changes only docs keeps the record valid. Save the closure plan as `closure-plan.md`.
4. **Then:**
   - a failed verification is handled as Test scope and final verification says (a flaky test, or fix tasks through the Review loop), and run again once the fixes are done;
   - when the design review produced a fix task, run it through the Review loop, run the final verification again (the record of step 2 no longer holds) and dispatch `@doc-writer` again, scoped to the fix commits, only when they changed what the docs describe;
   - continue the closure review with its evidence phase: the plan is not rewritten.

Report the step as one CHECKPOINT: the verification record, the docs changed and, when it ran, the design review's score and findings.

## Closure review

Where a workflow runs the closure review, it names the authorities to pass and any focus. A small change gets a single pass; any other change a review in three phases, split so that the strongest model plans and judges while a cheaper one does the volume: running the verification and collecting evidence. Each phase leaves its result on disk, so any phase can be repeated alone.

**Size.** In feature, refactor and fix work, the review is a single pass by `@closure-reviewer-lite` when all of these hold; otherwise, and whenever in doubt, it has three phases:

- the change is at most 400 lines added and removed (`git diff --shortstat <base>...HEAD`, leaving out lockfiles, generated files, docs and `docs/work/`);
- the plan has at most two tasks, a fix one;
- no migration or schema change, no volume check in the spec's data changes, no performance invariant;
- no security-sensitive code: authentication, authorization, sessions, secrets, cryptography, payments, input handled at a trust boundary (uploads, deserialization, SQL or shell commands built from input);
- no approved prototype: a material UI change is judged against it in three phases.

Greenfield, site and docs-init work always has three phases. Decide it when the last task is approved, before the closing steps, and record the choice and the criteria that decided it in `state.md` Notes and in `closure.md`.

**Single pass.** After the closing steps (see Closing in parallel, which then dispatches no closure plan), dispatch `@closure-reviewer-lite` with the authorities, the focus, the base, the Verification record of `state.md` and the deferred minor findings. It reads the whole diff, runs what the record does not cover and gives the verdict. On FAIL, fix as below and re-review with it, scoped. On ESCALATE, run the three phases, starting with the plan, and give `@closure-reviewer` the lite review's report; an escalation is not a closure failure.

**Three phases:**

1. **Plan.** Dispatch `@closure-reviewer` in plan mode with the authorities, the focus, your verification results (or, while it runs, that its record will be in `state.md`: see Closing in parallel), the deferred minor findings from `state.md` and an outline of the change: `git diff --stat <base>...HEAD` and the commit list, or the file tree when there is no base. Not the full diff. Save its plan as `closure-plan.md` in the work directory.
2. **Evidence.** Dispatch `@closure-auditor` with the work directory and the base branch. It executes the plan and writes `closure-evidence.md`. When the plan splits its items into lanes, dispatch one `@closure-auditor` per lane, together, in the foreground, each with its lane: lane 1 runs the plan's commands and writes `closure-evidence.md`, lane `<n>` only reads and quotes, and writes `closure-evidence-<n>.md`.
3. **Verdict.** Dispatch `@closure-reviewer` in verdict mode with the authorities, `closure-plan.md` and every `closure-evidence*.md`, or continue its planning session with the evidence when the environment lets you resume a subagent. On NEEDS-EVIDENCE, send its requests to one `@closure-auditor`, which appends them to `closure-evidence.md`, then ask for the verdict again; at most once per review round.

The full suites run once per commit (see Test scope and final verification). Give `@closure-reviewer` your Verification record from `state.md`: while HEAD is the recorded commit, its plan does not repeat those suites, and `@closure-auditor` quotes the record for them; the plan's commands cover what the record does not, such as a focused test, startup, an E2E journey or the design check.

On FAIL, fix the BLOCKING findings as the workflow says, run the final verification again once the fixes are done and record it, then review again, scoped: after a single pass, `@closure-reviewer-lite` on the previous findings and the fix commits; after three phases, the auditor on the fix commits and the previous findings, appended to the evidence, quoting the new record, and the verdict on the previous findings and the new changes; the plan is not rewritten. The workflow says what happens after repeated failures.

A phase that fails for a reason outside the review, such as a harness or provider error, is repeated alone from the saved artifacts. It does not count as a closure failure.

## Project conventions

`docs/conventions.md` (see `project-docs`) exists to correct the model where it errs. **Nothing enters, changes or leaves it without the user explicitly accepting that entry.**

**Collect.** During the work, record under Convention candidates in `state.md` only evidence that the model erred or had to guess, one line each with the evidence:

- a user correction at a gate;
- a recurring task-reviewer finding tagged `convention`;
- a blocker the escalator traced to a missing or unclear rule;
- a choice the implementer made between inconsistent patterns in the codebase.

A pattern that is merely observed in the code is not a candidate.

**Filter** at closure. Drop anything a linter, formatter or type checker enforces; generic good practice, or what the model already does right; one-off cases; style preferences without concrete impact. Keep at most three, strongest evidence first.

**Propose** in `closure.md` under Convention proposals, or write "none", the normal outcome. Each proposal gives the entry text, the evidence, and the action: add, change or remove an entry, or a lint rule as follow-up work. Present them at the delivery gate; each is accepted or rejected on its own, and no answer means rejected.

**Apply** only accepted proposals, before integration: `@doc-writer` writes the entries and you commit them separately. Accepted lint rules become follow-up work, not part of this workflow.

## UI prototypes

Prototypes live in the project, not in the work directory: in the project's one prototype system, described in `docs/prototypes.md` and defined by the `project-prototypes` skill. The system is chosen once, in an approved spec; `@ui-prototyper` sets it up, builds prototypes in it and never chooses it.

- A prototype is shown live at its gate as `project-prototypes` describes: the controller starts the system and presents the URLs.
- When the prototype is approved, commit it and record the commit in `state.md`.
- The approved prototype is an authority for implementation and closure. Reviewers read it from the recorded commit (`git show <commit>:<path>`) once it has been removed.
- Plans do not remove prototypes. At the delivery gate the user keeps or removes each one (default remove), and the decision is applied before integration.
- The system itself is permanent: removing a prototype never removes the system.

## Workflow switching

Stop and propose a switch when the work turns out to be of a different kind, for example:

- a fix whose correct resolution is new behavior → feature;
- a refactor that cannot preserve an invariant → feature, or an unplanned gate;
- a feature that needs a question answered before it can be specified → spike;
- a spike whose recommendation is accepted → feature or greenfield, with `findings.md` as input;
- a security audit whose follow-up work is chosen → fix or feature, one at a time, with the findings they cover quoted in their `brief.md`;
- a database audit whose follow-up work is chosen → fix, feature or refactor, one at a time, with the findings they cover and the volume model quoted in their `brief.md`.

A switch is a gate. On approval, close the current `state.md` (status `closed`, with the reason) and start the new workflow in a new work directory that references the previous one.

## Branches

Unless the project says otherwise, create a branch before the first change to project files (a prototype or implementation): `<workflow>/<slug>` (for example `feature/csv-export`, `fix/login-500`). Greenfield works on the default branch of a new repository or of one with no project yet (no commits, or only the agent harness), and on `greenfield/<slug>` inside a repository that already holds a project. A site works like greenfield when it is a project of its own, and on `site/<slug>` inside an existing repository. Spikes use `spike/<slug>` and are never merged. A batch uses `batch/<slug>`, or with stacked branches `batch/<slug>/<nn>-<story-slug>` per story; its runner creates and checks them out (see `workflow-batch`). A security or database audit creates no branch: it changes no project files. Docs bootstrapping uses `docs-init/<slug>`, design context bootstrapping `design-init/<slug>`.

Work on a branch in the current checkout. Creating branches and committing are autonomous. Pushing, merging and destructive git operations are not: they happen only at the delivery gate or with explicit permission. In a batch, the G1 batch approval is that permission for the runner's pushes and pull requests; nothing in a batch merges. In unattended mode the branch is the one the header names, and its push is asked as a permission that canovacc.io answers (see Unattended mode); plan-only creates no branch.

**Parallel work.** To run pieces of work at the same time, each one gets its own git worktree, created next to the main checkout with `/worktree new <slug>` (see `project-isolation`), and its own session opened inside it. In that session the worktree is the project: the workflow runs as anywhere else, creates its branch there and keeps its work directory, temporary files and environment in the worktree. Never run two sessions in one worktree, and never work on another checkout's files. A project that is not isolated can still have worktrees, but only one of its checkouts can run its environment at a time (see Environment); propose `/env-init` when parallel work needs more. After delivery, the worktree is removed with `/worktree remove <slug>` from another checkout, once the user agrees.

**Integration of parallel work.** Other work may have been integrated into the base branch since this branch started. Before executing a merge or a pull request at the delivery gate, bring the branch up to date with the base: merge the base into it, or rebase when the project prefers it and the branch was never pushed. Resolve conflicts. When the merge or rebase brought new commits, run the project's full verification again, record it in `state.md` and report the result; when the branch was already up to date, the recorded run stands and is not repeated. A conflict whose resolution changes approved behavior is an unplanned gate.

## Superpowers skills

Workflows decide sequencing, gates and artifacts. Superpowers skills supply technique inside a phase. Where they overlap, the workflow wins:

- `superpowers:brainstorming` — use its exploration and questioning. Its approval steps are replaced by the workflow gates, and its design document is the workflow's `spec.md`, not a file under `docs/superpowers/`. Its visual companion is not used for UI mockups or layouts: when a UI question needs to be seen, it is settled with a prototype in the project's prototype system.
- `superpowers:writing-plans` — use it to write `plan.md` in the work directory. The execution method is already chosen: subagent-driven. Do not ask the user to choose it. Each task's heading is `### Task <n>: <title>`, whatever its template shows, and the tasks go into the state as The plan's tasks says.
- `superpowers:subagent-driven-development` and `superpowers:executing-plans` — their continuous execution holds, as Run to completion above requires. Their own reasons to stop are reached only through an unplanned gate or an operation needing explicit permission; a plan defect the approved artifacts settle is ruled on, recorded in `decisions.md`, and the work goes on.
- `superpowers:subagent-driven-development` — use its loop with the named agents and the Review loop above, one task per implementer dispatch and one review after each: implementer → `@implementer`, task reviewer → `@task-reviewer`, more capable implementer → `@escalator`, final whole-branch reviewer → the Closure review above. Keep its ledger in the Tasks and Notes sections of `state.md`.
- `superpowers:dispatching-parallel-agents` — allowed where the workflow says so (research, documentation, the closing steps of Closing in parallel, the evidence lanes of the Closure review, a pipelined task review), with every agent in the foreground and all of them awaited in the same turn. No subagent of any workflow runs in the background, whatever a skill suggests (see Agent specialization in `AGENTS.md`).
- `superpowers:finishing-a-development-branch` — its integration choice (merge, PR, keep, discard) is part of the workflow's delivery gate. A pull request's title and description are in English (see Language in `AGENTS.md`).
- `superpowers:test-driven-development`, `superpowers:systematic-debugging`, `superpowers:verification-before-completion`, `superpowers:receiving-code-review` — use them as techniques whenever they apply.

If subagent dispatch is not available in the running environment, say so at the first gate, run implementation inline with `superpowers:executing-plans`, and keep review as a separate explicit pass against the task's requirements before moving on.

## Reporting

Every report to the user, at a gate, checkpoint or delivery, states what actually ran and what actually passed, as `AGENTS.md` requires. Include the work directory path.
