#!/usr/bin/env node
// Records a workflow's final verification and the checks of each task with real
// exit statuses, and says whether a record still holds (see Test scope and final
// verification in the workflow-rules skill).
//
// "Docs" below are the files the docs sync writes: Markdown under docs/ (outside
// docs/work/), docs/.docsignore, and CHANGELOG.md, FEATURES.md, ARCHITECTURE.md,
// PRODUCT.md, DESIGN.md and AGENTS.md at the root. They do not change what tests
// run, so commits that change only them, or workflow artifacts under docs/work/,
// need no new run.
//
//   node verify.mjs run <work-dir> "<command>" ["<command>"...]
//       refuses a working tree with uncommitted changes outside docs/work/ and the
//       docs, runs each command from the project root, writes their output to
//       verification.log in the work directory and appends the record to the
//       Verification section of its state.md:
//         - <40-hex commit> — `make test` exit 0; `make lint` exit 0 (recorded by verify.mjs)
//       Docs may be written while it runs (the docs sync in parallel).
//       Exit 0 when every command exited 0, 1 otherwise.
//
//   node verify.mjs start <work-dir> [--batch] "<command>" ["<command>"...]
//       the same run in the background, so that the controller can dispatch
//       other work meanwhile; returns at once. With --batch it runs
//       `batch.mjs verify` instead, for a story of a batch. Its console output
//       goes to verify-run.out in the work directory.
//
//   node verify.mjs wait <work-dir> [--timeout <seconds>]
//       waits for the background run, prints its output and exits with its
//       status. With --timeout, exits 3 if it is still running by then: call
//       wait again.
//
//   node verify.mjs check <work-dir> [--json]
//       whether the last record written by `run` holds for HEAD: every command
//       exited 0, HEAD is the recorded commit or a descendant whose later commits
//       change only docs/work/ or the docs, and the working tree has no changes
//       outside docs/work/. Lines written by hand never count. With --json:
//         {"valid": true, "head": "<40-hex>", "commit": "<40-hex>", "commands": [{"cmd": "make test", "exit": 0}]}
//         {"valid": false, "head": "…", "commit": "…" | null, "commands": […], "reason": "<why it does not hold>"}
//       and on an error {"error": "<message>", "code": <exit code>}.
//       Exit 0 when the record holds, 1 when it does not or on an error.
//
//   node verify.mjs task-run <work-dir> <task> "<command>" ["<command>"...]
//       the checks of one task (its affected tests and scoped quality checks),
//       run on its committed HEAD: refuses uncommitted changes outside
//       docs/work/, writes the output to task-checks/<task>.log and appends the
//       record to task-checks.md in the work directory:
//         - T2 <40-hex commit> — `mix test test/a_test.exs` exit 0 (recorded by verify.mjs task-run)
//       Exit 0 when every command exited 0, 1 otherwise.
//
//   node verify.mjs task-check <work-dir> <task> [--commit <rev>] [--json]
//       whether the last record of that task holds for <rev> (default HEAD):
//       every command exited 0, and <rev> is the recorded commit or a
//       descendant whose later commits change only docs/work/ or the docs. The
//       working tree is not checked: a reviewer may check a task while the next
//       one is being written. Output as for check, with "task" and "target".
//
// <work-dir> is a workflow work directory (docs/work/<dir>/) holding state.md,
// relative to the current directory or absolute.
// Exit code 2: usage. No dependencies: Node 18+.

import { spawn, spawnSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const args = process.argv.slice(2)
const [command, dirArg] = args
const json = (command === "check" || command === "task-check") && args.includes("--json")
const SCRIPT = fileURLToPath(import.meta.url)

const RECORD_TAG = "(recorded by verify.mjs)"
const RECORD = /^- ([0-9a-f]{40}) — (.+) \(recorded by verify\.mjs\)$/
const TASK_TAG = "(recorded by verify.mjs task-run)"
const TASK_RECORD = /^- (\S+) ([0-9a-f]{40}) — (.+) \(recorded by verify\.mjs task-run\)$/
const TASK_ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/
// Workflow artifacts: never part of what the tests run.
const ARTIFACTS = /^docs\/work\//
// The files the docs sync writes: they do not change what the tests run either.
const DOCS = /^(docs\/(?!work\/)(.+\.md|\.docsignore)|CHANGELOG\.md|FEATURES\.md|ARCHITECTURE\.md|PRODUCT\.md|DESIGN\.md|AGENTS\.md)$/
// Commits after a record that change only these need no new run.
const NO_RERUN = (f) => ARTIFACTS.test(f) || DOCS.test(f)
const USAGE = [
  'usage: verify.mjs run <work-dir> "<command>" ["<command>"...]',
  '       verify.mjs start <work-dir> [--batch] "<command>" ["<command>"...]',
  "       verify.mjs wait <work-dir> [--timeout <seconds>]",
  "       verify.mjs check <work-dir> [--json]",
  '       verify.mjs task-run <work-dir> <task> "<command>" ["<command>"...]',
  "       verify.mjs task-check <work-dir> <task> [--commit <rev>] [--json]",
].join("\n")

function fail(message, code = 1) {
  if (json) console.log(JSON.stringify({ error: message, code }, null, 2))
  else console.error(message)
  process.exit(code)
}

function sh(cmd, a, cwd) {
  const r = spawnSync(cmd, a, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 })
  return { ok: r.status === 0, out: r.stdout || "", err: (r.stderr || r.error?.message || "").trim() }
}

function git(root, ...a) {
  const r = sh("git", a, root)
  if (!r.ok) fail(`git ${a.join(" ")} failed: ${r.err}`)
  return r.out.trim()
}

// The work directory, its state.md and the project root.
function locate(dir) {
  if (!dir || dir.startsWith("--")) fail(USAGE, 2)
  const workDir = path.resolve(dir)
  const stateFile = path.join(workDir, "state.md")
  if (!fs.existsSync(stateFile)) fail(`no state.md in ${workDir}`)
  const top = sh("git", ["rev-parse", "--show-toplevel"], workDir)
  if (!top.ok) fail(`${workDir} is not inside a git repository`)
  return { workDir, stateFile, root: top.out.trim() }
}

// Changes of the working tree that are not in HEAD, outside docs/work/ (and
// outside the docs too with `docs: true`): tracked files changed, and untracked
// files that are not ignored.
function uncommitted(root, { docs = false } = {}) {
  const r = sh("git", ["status", "--porcelain", "--untracked-files=all"], root)
  if (!r.ok) fail(`git status failed: ${r.err}`)
  return r.out
    .split("\n")
    .filter(Boolean)
    .filter((l) => {
      const file = l.slice(3).replace(/^"/, "")
      return !(ARTIFACTS.test(file) || (docs && DOCS.test(file)))
    })
}

// Runs the commands one by one from the project root, appending their output to
// logFile, and returns their exit statuses.
function runCommands(root, commands, logFile) {
  const results = []
  for (const cmd of commands) {
    fs.appendFileSync(logFile, `\n$ ${cmd}\n`)
    const fd = fs.openSync(logFile, "a")
    const r = spawnSync("sh", ["-c", cmd], { cwd: root, stdio: ["ignore", fd, fd] })
    fs.closeSync(fd)
    const exit = r.status ?? (r.signal ? 143 : 127)
    fs.appendFileSync(logFile, `exit ${exit}\n`)
    results.push({ cmd, exit })
    console.log(`\`${cmd}\` exit ${exit}`)
  }
  return results
}

function checkCommands(commands) {
  if (!commands.length) fail(USAGE, 2)
  for (const c of commands)
    if (!c.trim() || /[`\n]/.test(c)) fail(`a command must be one line without backticks: ${JSON.stringify(c)}`, 2)
}

function printFailures(results, logFile) {
  const failed = results.filter((r) => r.exit !== 0)
  if (!failed.length) return 0
  console.log(`failed: ${failed.map((r) => `\`${r.cmd}\``).join(", ")}; the tail of the output:`)
  console.log(fs.readFileSync(logFile, "utf8").split("\n").slice(-60).join("\n"))
  return 1
}

// Why <commit> no longer stands for <target>, or undefined when it does: the
// target is the commit, or a descendant whose later commits change only
// workflow artifacts or docs.
function staleness(root, commit, target, what, line, name = target.slice(0, 12)) {
  if (commit === target) return undefined
  if (!sh("git", ["rev-parse", "--verify", "--quiet", `${commit}^{commit}`], root).ok)
    return `the recorded ${what} is on ${commit.slice(0, 12)}, which is not a commit of this repository (record: "${line}")`
  if (!sh("git", ["merge-base", "--is-ancestor", commit, target], root).ok)
    return `the recorded ${what} is on ${commit.slice(0, 12)}, which is not in the history of ${name}: run it again`
  const code = git(root, "diff", "--name-only", commit, target).split("\n").filter((f) => f && !NO_RERUN(f))
  if (code.length)
    return `the recorded ${what} is on ${commit.slice(0, 12)}, and the commits after it up to ${name} change more than workflow artifacts and docs (${code.slice(0, 5).join(", ")}${code.length > 5 ? ", …" : ""}): run it again`
  return undefined
}

// A record line written by `run`, or undefined for any other line.
function parseRecord(line) {
  const m = line.trimEnd().match(RECORD)
  if (!m || !/^`[^`\n]+` exit \d+(; `[^`\n]+` exit \d+)*$/.test(m[2])) return undefined
  const commands = [...m[2].matchAll(/`([^`\n]+)` exit (\d+)/g)].map((p) => ({ cmd: p[1], exit: Number(p[2]) }))
  return { commit: m[1], commands, line: line.trimEnd() }
}

// The records of the Verification section, and its other lines.
function readVerification(stateFile) {
  const text = fs.readFileSync(stateFile, "utf8")
  const records = []
  const lines = []
  const section = text.split(/^## /m).find((s) => /^Verification\b/.test(s))
  if (section)
    for (const line of section.split("\n").slice(1)) {
      if (!line.trim()) continue
      lines.push(line.trimEnd())
      const record = parseRecord(line)
      if (record) records.push(record)
    }
  return { records, lines }
}

// Appends a line at the end of the Verification section of state.md, creating
// the section when it is missing.
function appendToVerification(file, line) {
  const text = fs.readFileSync(file, "utf8")
  const lines = text.split("\n")
  const start = lines.findIndex((l) => /^## Verification\b/.test(l))
  if (start === -1) {
    fs.writeFileSync(file, `${text.replace(/\n*$/, "\n")}\n## Verification\n${line}\n`)
    return
  }
  let end = lines.findIndex((l, i) => i > start && /^## /.test(l))
  if (end === -1) end = lines.length
  let at = end
  while (at > start + 1 && !lines[at - 1].trim()) at--
  lines.splice(at, 0, line)
  fs.writeFileSync(file, lines.join("\n"))
}

// --- run -----------------------------------------------------------------------

function refuseDirty(root, what, opts) {
  const dirty = uncommitted(root, opts)
  if (dirty.length)
    fail(`commit the work first: the ${what} is recorded on a commit, and these changes are not in HEAD:\n${dirty.join("\n")}`)
}

function run(dir, commands) {
  checkCommands(commands)
  const { workDir, stateFile, root } = locate(dir)
  refuseDirty(root, "final verification", { docs: true })
  const head = git(root, "rev-parse", "HEAD")
  const logFile = path.join(workDir, "verification.log")
  fs.writeFileSync(logFile, `final verification on ${head}, ${new Date().toISOString()}\n`)
  const results = runCommands(root, commands, logFile)
  if (git(root, "rev-parse", "HEAD") !== head || uncommitted(root, { docs: true }).length)
    fail("the verification changed the working tree or HEAD, so it was not recorded: commit or revert what it changed and run it again")
  appendToVerification(stateFile, `- ${head} — ${results.map((r) => `\`${r.cmd}\` exit ${r.exit}`).join("; ")} ${RECORD_TAG}`)
  console.log(`recorded in ${path.relative(root, stateFile)}; output in ${path.relative(root, logFile)}`)
  return printFailures(results, logFile)
}

// --- start and wait ------------------------------------------------------------

const BATCH_SCRIPT = path.resolve(path.dirname(SCRIPT), "../../workflow-batch/scripts/batch.mjs")
const runFiles = (workDir) => ({
  info: path.join(workDir, "verify-run.json"),
  out: path.join(workDir, "verify-run.out"),
  exit: path.join(workDir, "verify-run.exit"),
})

function alive(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    return e.code === "EPERM"
  }
}

function start(dir, rest) {
  const batch = rest.includes("--batch")
  const commands = rest.filter((a) => a !== "--batch" && a !== "--")
  checkCommands(commands)
  const { workDir, root } = locate(dir)
  const files = runFiles(workDir)
  if (fs.existsSync(files.info) && !fs.existsSync(files.exit)) {
    const { pid } = JSON.parse(fs.readFileSync(files.info, "utf8"))
    if (alive(pid)) fail(`a verification is already running in the background (pid ${pid}): wait for it with \`node ${SCRIPT} wait ${dir}\``)
  }
  if (batch && !fs.existsSync(BATCH_SCRIPT)) fail(`batch.mjs not found at ${BATCH_SCRIPT}`)
  // Refuse now what the run would refuse, so the error is seen at once.
  refuseDirty(root, "final verification", { docs: true })
  for (const f of [files.out, files.exit]) fs.rmSync(f, { force: true })
  const fd = fs.openSync(files.out, "a")
  const child = spawn(process.execPath, [SCRIPT, "_background", workDir, batch ? "batch" : "run", ...commands], {
    cwd: root,
    detached: true,
    stdio: ["ignore", fd, fd],
  })
  fs.closeSync(fd)
  fs.writeFileSync(files.info, `${JSON.stringify({ pid: child.pid, started: new Date().toISOString(), batch, commands }, null, 2)}\n`)
  child.unref()
  console.log(`started in the background (pid ${child.pid}); wait for it with \`node ${SCRIPT} wait ${dir}\``)
  return 0
}

// The background process: runs the verification and writes its exit status.
function background(workDir, mode, commands) {
  const runner = mode === "batch" ? [BATCH_SCRIPT, "verify"] : [SCRIPT, "run"]
  const r = spawnSync(process.execPath, [...runner, workDir, ...commands], { stdio: "inherit" })
  fs.writeFileSync(runFiles(workDir).exit, `${r.status ?? 1}\n`)
  return r.status ?? 1
}

function wait(dir, rest) {
  const i = rest.indexOf("--timeout")
  const timeout = i === -1 ? undefined : Number(rest[i + 1])
  if (i !== -1 && !(timeout >= 0)) fail(USAGE, 2)
  const { workDir } = locate(dir)
  const files = runFiles(workDir)
  if (!fs.existsSync(files.info)) fail(`no verification was started in the background in ${workDir}: start it with \`node ${SCRIPT} start\``)
  const { pid } = JSON.parse(fs.readFileSync(files.info, "utf8"))
  const until = timeout === undefined ? Infinity : Date.now() + timeout * 1000
  const pause = new Int32Array(new SharedArrayBuffer(4))
  for (;;) {
    if (fs.existsSync(files.exit)) {
      const status = Number(fs.readFileSync(files.exit, "utf8").trim())
      process.stdout.write(fs.existsSync(files.out) ? fs.readFileSync(files.out, "utf8") : "")
      return Number.isInteger(status) ? status : 1
    }
    if (!alive(pid) && !fs.existsSync(files.exit)) {
      const out = fs.existsSync(files.out) ? fs.readFileSync(files.out, "utf8") : ""
      fail(`the background verification (pid ${pid}) stopped without finishing; its output:\n${out}`)
    }
    if (Date.now() >= until) {
      console.log(`still running (pid ${pid}): call \`node ${SCRIPT} wait ${dir}\` again`)
      return 3
    }
    Atomics.wait(pause, 0, 0, 1000)
  }
}

// --- check ---------------------------------------------------------------------

// The reason the last record does not hold for HEAD, or undefined when it does.
function reasonAgainst(root, { records, lines }, head) {
  const record = records.at(-1)
  const expected = 'record it with `node verify.mjs run <work-dir> "<command>"...`'
  if (!record) {
    const last = lines.at(-1)
    return last
      ? `no final verification recorded by verify.mjs in the Verification section of state.md (its last line is "${last}"): ${expected}`
      : `no final verification is recorded in state.md: ${expected}`
  }
  const failed = record.commands.filter((c) => c.exit !== 0)
  if (failed.length)
    return `the recorded final verification has a failing command: ${failed.map((c) => `\`${c.cmd}\` exit ${c.exit}`).join(", ")} (record: "${record.line}")`
  const stale = staleness(root, record.commit, head, "final verification", record.line, `HEAD ${head.slice(0, 12)}`)
  if (stale) return stale
  const dirty = uncommitted(root)
  if (dirty.length)
    return `the working tree has changes outside docs/work/ that are not in HEAD: ${dirty.slice(0, 5).map((l) => l.slice(3)).join(", ")}${dirty.length > 5 ? ", …" : ""}`
  return undefined
}

function check(dir) {
  const { stateFile, root } = locate(dir)
  const verification = readVerification(stateFile)
  const head = git(root, "rev-parse", "HEAD")
  const record = verification.records.at(-1)
  const reason = reasonAgainst(root, verification, head)
  const result = { valid: !reason, head, commit: record?.commit ?? null, commands: record?.commands ?? [], ...(reason ? { reason } : {}) }
  if (json) console.log(JSON.stringify(result, null, 2))
  else console.log(reason ? `not valid: ${reason}` : `valid: the record on ${record.commit.slice(0, 12)} holds for HEAD ${head.slice(0, 12)}`)
  return reason ? 1 : 0
}

// --- task-run and task-check --------------------------------------------------

function taskFiles(workDir, task) {
  if (!task || !TASK_ID.test(task)) fail(`a task is named by letters, digits, dots, dashes or underscores, like T2: ${JSON.stringify(task ?? "")}`, 2)
  return { records: path.join(workDir, "task-checks.md"), log: path.join(workDir, "task-checks", `${task}.log`) }
}

function taskRun(dir, task, commands) {
  checkCommands(commands)
  const { workDir, root } = locate(dir)
  const files = taskFiles(workDir, task)
  refuseDirty(root, `checks of ${task}`)
  const head = git(root, "rev-parse", "HEAD")
  fs.mkdirSync(path.dirname(files.log), { recursive: true })
  fs.writeFileSync(files.log, `checks of ${task} on ${head}, ${new Date().toISOString()}\n`)
  const results = runCommands(root, commands, files.log)
  if (git(root, "rev-parse", "HEAD") !== head || uncommitted(root).length)
    fail("the checks changed the working tree or HEAD, so they were not recorded: commit or revert what they changed and run them again")
  if (!fs.existsSync(files.records)) fs.writeFileSync(files.records, "# Task checks\n\n")
  const line = `- ${task} ${head} — ${results.map((r) => `\`${r.cmd}\` exit ${r.exit}`).join("; ")} ${TASK_TAG}`
  fs.appendFileSync(files.records, `${line}\n`)
  console.log(`recorded in ${path.relative(root, files.records)}; output in ${path.relative(root, files.log)}`)
  return printFailures(results, files.log)
}

function taskCheck(dir, task, rest) {
  const { workDir, root } = locate(dir)
  const files = taskFiles(workDir, task)
  const i = rest.indexOf("--commit")
  const rev = i === -1 ? "HEAD" : rest[i + 1]
  if (!rev || rev.startsWith("--")) fail(USAGE, 2)
  const resolved = sh("git", ["rev-parse", "--verify", "--quiet", `${rev}^{commit}`], root)
  if (!resolved.ok) fail(`${rev} is not a commit of this repository`)
  const target = resolved.out.trim()
  const records = (fs.existsSync(files.records) ? fs.readFileSync(files.records, "utf8").split("\n") : [])
    .map((l) => l.trimEnd().match(TASK_RECORD))
    .filter((m) => m && m[1] === task && /^`[^`\n]+` exit \d+(; `[^`\n]+` exit \d+)*$/.test(m[3]))
    .map((m) => ({
      commit: m[2],
      line: m[0],
      commands: [...m[3].matchAll(/`([^`\n]+)` exit (\d+)/g)].map((p) => ({ cmd: p[1], exit: Number(p[2]) })),
    }))
  const record = records.at(-1)
  let reason
  if (!record) reason = `no checks of ${task} recorded by verify.mjs task-run in task-checks.md: record them with \`node ${SCRIPT} task-run <work-dir> ${task} "<command>"...\``
  else {
    const failed = record.commands.filter((c) => c.exit !== 0)
    if (failed.length) reason = `the recorded checks of ${task} have a failing command: ${failed.map((c) => `\`${c.cmd}\` exit ${c.exit}`).join(", ")}`
    else reason = staleness(root, record.commit, target, `checks of ${task}`, record.line)
  }
  const result = { valid: !reason, task, target, commit: record?.commit ?? null, commands: record?.commands ?? [], ...(reason ? { reason } : {}) }
  if (json) console.log(JSON.stringify(result, null, 2))
  else console.log(reason ? `not valid: ${reason}` : `valid: the checks of ${task} on ${record.commit.slice(0, 12)} hold for ${target.slice(0, 12)}: ${record.commands.map((c) => `\`${c.cmd}\``).join(", ")}`)
  return reason ? 1 : 0
}

const rest = args.slice(2)
const commandsOf = (a) => a.filter((x, i) => !(i === 0 && x === "--"))
if (command === "run") process.exitCode = run(dirArg, commandsOf(rest))
else if (command === "start") process.exitCode = start(dirArg, rest)
else if (command === "wait") process.exitCode = wait(dirArg, rest)
else if (command === "_background") process.exitCode = background(dirArg, rest[0], rest.slice(1))
else if (command === "check") process.exitCode = check(dirArg)
else if (command === "task-run") process.exitCode = taskRun(dirArg, rest[0], commandsOf(rest.slice(1)))
else if (command === "task-check") process.exitCode = taskCheck(dirArg, rest[0], rest.slice(1))
else fail(USAGE, 2)
