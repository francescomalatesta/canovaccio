// Tests of state.mjs and of the state contract fixtures in contract/state/.
//
//   node --test skills/workflow-rules/scripts/state.test.mjs
//   UPDATE_CONTRACT=1 node --test skills/workflow-rules/scripts/state.test.mjs   (rewrites contract/**/*.expected.json)
//
// Scratch work directories live in .canovaccio/tmp/state-tests/ of this
// repository and are removed at the end.

import { spawnSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { after, test } from "node:test"
import assert from "node:assert/strict"
import { fileURLToPath } from "node:url"
import { FIELDS, STATUSES, WORKFLOWS, readState } from "./state.mjs"

const here = path.dirname(fileURLToPath(import.meta.url))
const SCRIPT = path.join(here, "state.mjs")
const REPO = path.resolve(here, "../../..")
const CONTRACT = path.join(REPO, "contract", "state")
const SCHEMA = path.join(here, "..", "reference", "state.schema.json")
const TMP = path.join(REPO, ".canovaccio", "tmp", "state-tests")
fs.rmSync(TMP, { recursive: true, force: true })
fs.mkdirSync(TMP, { recursive: true })
after(() => fs.rmSync(TMP, { recursive: true, force: true }))

let n = 0
function workDir(files = {}) {
  const dir = path.join(TMP, `w${++n}`)
  fs.mkdirSync(dir, { recursive: true })
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text)
  return dir
}

function run(...args) {
  const r = spawnSync("node", [SCRIPT, ...args], { encoding: "utf8" })
  return { code: r.status, out: r.stdout, err: r.stderr }
}

const md = (dir) => fs.readFileSync(path.join(dir, "state.md"), "utf8")
const json = (dir) => JSON.parse(fs.readFileSync(path.join(dir, "state.json"), "utf8"))
const bytes = (dir) => `${md(dir)}\u0000${fs.readFileSync(path.join(dir, "state.json"), "utf8")}`

// --- the contract -------------------------------------------------------------

function expectedOf(state) {
  const { source, problems, warnings, ...rest } = state
  return { source, ...rest, problem_fields: [...new Set(problems.map((p) => p.field))].sort() }
}

for (const [kind, file] of [
  ["markdown", "state.md"],
  ["json", "state.json"],
]) {
  const dir = path.join(CONTRACT, kind)
  for (const fixture of fs.readdirSync(dir).filter((f) => f.endsWith(`.${file}`))) {
    test(`contract: ${kind}/${fixture}`, () => {
      const w = workDir({ [file]: fs.readFileSync(path.join(dir, fixture), "utf8") })
      const expectedFile = path.join(dir, fixture.replace(`.${file}`, ".expected.json"))
      // UPDATE_CONTRACT=1 rewrites the expected results after a deliberate change.
      if (process.env.UPDATE_CONTRACT) fs.writeFileSync(expectedFile, `${JSON.stringify(expectedOf(readState(w)), null, 2)}\n`)
      assert.deepEqual(expectedOf(readState(w)), JSON.parse(fs.readFileSync(expectedFile, "utf8")))
    })
  }
}

test("contract: every fixture has its expected result", () => {
  for (const kind of ["markdown", "json"]) {
    const names = fs.readdirSync(path.join(CONTRACT, kind))
    const inputs = names.filter((f) => !f.endsWith(".expected.json")).map((f) => f.replace(/\.state\.(md|json)$/, ""))
    const outputs = names.filter((f) => f.endsWith(".expected.json")).map((f) => f.replace(".expected.json", ""))
    assert.deepEqual(inputs.sort(), outputs.sort())
  }
})

test("the JSON schema lists the same fields and values as state.mjs", () => {
  const schema = JSON.parse(fs.readFileSync(SCHEMA, "utf8"))
  assert.deepEqual(schema.properties.status.enum, STATUSES)
  assert.deepEqual(schema.properties.workflow.enum, WORKFLOWS)
  for (const f of FIELDS) {
    assert.ok(schema.properties[f.key], `${f.key} is in the schema`)
    if (f.values) assert.deepEqual(schema.properties[f.key].enum, f.values, f.key)
  }
  const keys = Object.keys(schema.properties).filter((k) => !["schema", "gates", "tasks", "extra"].includes(k))
  assert.deepEqual(keys.sort(), FIELDS.map((f) => f.key).sort())
})

// --- writing ------------------------------------------------------------------

test("init writes state.json and a managed block with no comments in the values", () => {
  const w = workDir()
  const r = run("init", w, "--workflow", "feature", "--phase", "setup", "--managed-by", "canovacc.io", "--mode", "plan-only", "--item", "FAT-42")
  assert.equal(r.code, 0, r.err)
  assert.deepEqual(json(w), { schema: 1, workflow: "feature", status: "active", phase: "setup", managed_by: "canovacc.io", mode: "plan-only", item: "FAT-42", gates: [], tasks: [] })
  assert.match(md(w), /^<!-- canovaccio:state:start/)
  assert.match(md(w), /\n- Status: active\n/)
  assert.doesNotMatch(md(w).split("\n").slice(1).join("\n"), /<!--(?! canovaccio:state:end)/)
  assert.equal(run("check", w).code, 0)
})

test("init keeps what an existing state.md has besides the block, and refuses a second init", () => {
  const w = workDir({ "state.md": "## Notes\n- first note\n" })
  assert.equal(run("init", w, "--workflow", "fix").code, 0)
  assert.match(md(w), /<!-- canovaccio:state:end -->\n\n## Notes\n- first note\n$/)
  const r = run("init", w, "--workflow", "fix")
  assert.equal(r.code, 2)
  assert.match(r.err, /exists/)
})

test("init refuses a state.md written by hand and points to import", () => {
  const w = workDir({ "state.md": "# State\n\n- Workflow: fix\n- Status: active\n" })
  const r = run("init", w, "--workflow", "fix")
  assert.equal(r.code, 2)
  assert.match(r.err, /import/)
  assert.ok(!fs.existsSync(path.join(w, "state.json")))
})

test("set normalises values and refuses the ones outside their enum, writing nothing", () => {
  const w = workDir()
  run("init", w, "--workflow", "feature")
  assert.equal(run("set", w, "status", "Ready", "phase", "5. Docs sync", "closure", "pass", "minor-findings", "defer").code, 0)
  const state = json(w)
  assert.equal(state.status, "ready")
  assert.equal(state.phase, "docs-sync")
  assert.equal(state.closure, "PASS")
  assert.equal(state.minor_findings, "defer")
  const before = bytes(w)
  for (const [field, value, message] of [
    ["status", "done", /one of active, waiting-gate/],
    ["status", "ready <!-- comment -->", /one of/],
    ["mode", "auto", /interactive, plan-only, unattended/],
    ["branch", "feature/x (merged)", /git branch/],
    ["colour", "blue", /unknown field/],
  ]) {
    const r = run("set", w, field, value)
    assert.equal(r.code, 2, `${field} ${value}`)
    assert.match(r.err, message)
  }
  // A refused pair refuses the whole call.
  assert.equal(run("set", w, "status", "blocked", "status", "nope").code, 2)
  assert.equal(bytes(w), before)
})

test("the same change twice gives the same bytes", () => {
  const w = workDir()
  run("init", w, "--workflow", "feature")
  run("set", w, "status", "waiting-gate")
  const once = bytes(w)
  run("set", w, "status", "waiting-gate")
  assert.equal(bytes(w), once)
  run("render", w)
  assert.equal(bytes(w), once)
})

test("unset removes a field but never workflow or status", () => {
  const w = workDir()
  run("init", w, "--workflow", "feature", "--branch", "feature/x")
  assert.equal(run("unset", w, "branch").code, 0)
  assert.equal(json(w).branch, undefined)
  assert.equal(run("unset", w, "status").code, 2)
})

test("gates are added, decided with a date and reopened", () => {
  const w = workDir()
  run("init", w, "--workflow", "feature")
  assert.equal(run("gate", w, "add", "G1 spec+plan").code, 0)
  assert.equal(run("gate", w, "add", "G1 spec+plan").code, 0, "adding the same gate again is a no-op")
  assert.equal(run("gate", w, "add", "G1 other").code, 2)
  assert.equal(run("gate", w, "add", "spec approval").code, 2)
  assert.equal(run("gate", w, "G1", "approved", "--date", "2026-09-27", "--detail", "spec.md, plan.md").code, 0)
  assert.match(md(w), /\n- \[x\] G1 spec\+plan — approved 2026-09-27 — spec.md, plan.md\n/)
  assert.equal(run("gate", w, "G1", "maybe").code, 2)
  assert.equal(run("gate", w, "G9", "approved").code, 2)
  assert.equal(run("gate", w, "G1", "open").code, 0)
  assert.deepEqual(json(w).gates, [{ id: "G1", label: "G1 spec+plan", done: false, detail: "spec.md, plan.md" }])
  run("gate", w, "add", "U1 escalation")
  run("gate", w, "U1", "answered")
  assert.match(json(w).gates[1].date, /^\d{4}-\d{2}-\d{2}$/)
})

test("tasks are added, done with their note, retitled and removed", () => {
  const w = workDir()
  run("init", w, "--workflow", "feature")
  assert.equal(run("task", w, "add", "T1", "export endpoint").code, 0)
  assert.equal(run("task", w, "add", "T2", "download\nbutton").code, 0)
  assert.equal(run("task", w, "add", "T1", "another title").code, 2)
  assert.equal(run("task", w, "T1", "done", "--note", "implementer → review: approved").code, 0)
  assert.equal(run("task", w, "T1", "done", "approved").code, 2)
  assert.equal(run("task", w, "T2", "title", "download button").code, 0)
  assert.match(md(w), /\n- \[x\] T1 export endpoint — implementer → review: approved\n- \[ \] T2 download button\n/)
  assert.equal(run("task", w, "T2", "remove").code, 0)
  assert.equal(run("task", w, "T3", "done").code, 2)
  assert.deepEqual(json(w).tasks.map((t) => t.key), ["T1"])
})

test("check finds a managed block changed by hand, and render restores it", () => {
  const w = workDir()
  run("init", w, "--workflow", "feature")
  fs.writeFileSync(path.join(w, "state.md"), md(w).replace("- Status: active", "- Status: ready"))
  const r = run("check", w, "--json")
  assert.equal(r.code, 1)
  assert.match(JSON.parse(r.out).problems.join(" "), /by hand/)
  // state.json still decides, and the reader is told.
  const state = readState(w)
  assert.equal(state.status, "active")
  assert.match(state.warnings.join(" "), /by hand/)
  assert.equal(run("render", w).code, 0)
  assert.equal(run("check", w).code, 0)
})

test("a change keeps the sections around the block, including lines appended to Verification", () => {
  const w = workDir()
  run("init", w, "--workflow", "feature")
  fs.appendFileSync(path.join(w, "state.md"), "\n## Notes\n- a note\n\n## Verification\n- abc — `make test` exit 0 (recorded by verify.mjs)\n")
  run("set", w, "status", "ready")
  assert.match(md(w), /- Status: ready\n/)
  assert.match(md(w), /<!-- canovaccio:state:end -->\n\n## Notes\n- a note\n\n## Verification\n- abc — `make test` exit 0 \(recorded by verify.mjs\)\n$/)
})

test("commands that need state.json say what to run", () => {
  const empty = workDir()
  assert.match(run("set", empty, "status", "ready").err, /init/)
  const legacy = workDir({ "state.md": "# State\n- Workflow: fix\n- Status: active\n" })
  assert.match(run("set", legacy, "status", "ready").err, /import/)
  const broken = workDir({ "state.json": "{", "state.md": "" })
  assert.equal(run("set", broken, "status", "ready").code, 1)
})

// --- import -----------------------------------------------------------------------

test("import turns a state.md written by hand into state.json and keeps its other sections", () => {
  const text = fs.readFileSync(path.join(CONTRACT, "markdown", "template-comments.state.md"), "utf8")
  const w = workDir({ "state.md": text })
  const r = run("import", w)
  assert.equal(r.code, 0, r.err)
  const state = json(w)
  assert.equal(state.status, "ready")
  assert.equal(state.gates.length, 3)
  assert.equal(state.tasks.length, 3)
  const out = md(w)
  assert.match(out, /^<!-- canovaccio:state:start/)
  for (const section of ["## Environment", "## Notes", "## Verification"]) assert.equal(out.split(section).length, 2, section)
  assert.doesNotMatch(out.split("<!-- canovaccio:state:end -->")[1], /^## (Gates|Tasks)/m)
  assert.equal(run("check", w).code, 0)
  assert.deepEqual(expectedOf(readState(w)), { ...expectedOf(readState(workDir({ "state.md": text }))), source: "json" })
})

test("import writes nothing while status cannot be read, and takes it from an option", () => {
  const text = "# State\n\n- Workflow: feature\n- Status: done\n\n## Notes\n- n\n"
  const w = workDir({ "state.md": text })
  const r = run("import", w)
  assert.equal(r.code, 1)
  assert.match(r.err, /status cannot be "done"/)
  assert.match(r.err, /--status/)
  assert.ok(!fs.existsSync(path.join(w, "state.json")))
  assert.equal(md(w), text)
  assert.equal(run("import", w, "--status", "closed").code, 0)
  assert.equal(json(w).status, "closed")
  assert.match(md(w), /## Notes\n- n\n$/)
})

test("no temporary file is left behind", () => {
  const w = workDir()
  run("init", w, "--workflow", "spike")
  run("set", w, "status", "closed")
  assert.deepEqual(fs.readdirSync(w).sort(), ["state.json", "state.md"])
})

test("show --json is the reader's view, and exits 1 on a state that cannot be acted on", () => {
  const w = workDir({ "state.md": "# State\n- Workflow: feature\n- Status: finished\n" })
  const r = run("show", w, "--json")
  assert.equal(r.code, 1)
  const state = JSON.parse(r.out)
  assert.equal(state.source, "markdown")
  assert.equal(state.status, null)
  assert.equal(state.problems[0].field, "status")
})

test("usage errors exit 2", () => {
  assert.equal(run().code, 2)
  assert.equal(run("fly", workDir()).code, 2)
  assert.equal(run("set", workDir()).code, 2)
})
