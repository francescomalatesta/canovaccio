# The state contract

How tools and apps read a workflow's state. canovaccio writes it, and canovacc.io, `batch.mjs` and any other reader read it. The fixtures in this directory are checked by `skills/workflow-rules/scripts/state.test.mjs`, and a reader in another language checks itself against the same fixtures.

## Where the state is

A work directory `docs/work/<dir>/` holds:

- `state.json`, written only by `skills/workflow-rules/scripts/state.mjs` and valid against `skills/workflow-rules/reference/state.schema.json`. **This is the state.** A reader reads this file and nothing else when it exists.
- `state.md`, the view of the state for people and agents. Its managed block, between `<!-- canovaccio:state:start … -->` and `<!-- canovaccio:state:end -->`, is regenerated from `state.json` on every change. The rest of it (Environment, Notes, Verification and so on) is free text.

Work directories written before `state.json` existed have only `state.md`. A reader may fall back to it, with the rules below. Such a state is marked `"source": "markdown"`.

## Reading

A reader returns the state normalised as in the `*.expected.json` fixtures:

- `source`: `json`, `markdown` or `none`;
- every field of the schema, `null` when absent: `workflow`, `status`, `phase`, `branch`, `delivery`, `batch`, `closure`, `minor_findings`, `impeccable`, `advisory`, `design_review`, `tracker`, `managed_by`, `mode`, `item`;
- `gates` and `tasks`, as in the schema;
- `extra`, only when a Markdown header had lines that are not fields;
- `problem_fields`: the sorted, distinct names of what could not be read (a field name, `gates`, `tasks`, `header`, `schema` or `file`). The fixtures leave out the reader's wording of each problem.

A field with a problem is `null`. **A reader never acts on a state whose `status` is `null`**: it reports the problem, so a person can see it, instead of treating the state as still in progress.

### From `state.json`

- Not valid JSON, or not an object: everything is `null`, problem `file`.
- `schema` other than `1`: nothing is read, problem `schema`. A newer canovaccio than the reader is reported, not guessed at.
- A field outside its enum or pattern, or not in its normalised form (`"Ready"` instead of `"ready"`): that field is `null`.
- An invalid gate or task: the whole list is empty, problem `gates` or `tasks`.

### From `state.md` written by hand

- Fields are read only in the header, before the first `##` or `###` heading. A field inside a later section (Environment, Notes) is not a field.
- Lines inside fenced code blocks are not read.
- A field is `- Name: value`, with `-`, `*` or `+`, and the name may be in `**bold**`. The value is cleaned before it is checked: HTML comments are removed; for every field but `tracker` and `batch`, so is everything after ` — `, ` – `, ` -- ` or ` (`; backticks, quotes and emphasis around it and a trailing period are removed. Enums are matched without case, and a phase becomes kebab-case without its number (`5. Docs sync` → `docs-sync`).
- The same field twice with the same value is one field; with two values it is ambiguous: `null`, with a problem.
- A value outside the enum is `null`, with a problem (`Status: done` is not a status).
- The sections `Gates` and `Tasks` are matched without case, at level 2 or 3, with or without a trailing `(…)`. A gate line is `- [ ] <id> <label> — <outcome> <date> — <detail>`; a task line is `- [ ] <key> <title> — <note>`, where the note is the last ` — ` segment and the key may be in bold or followed by a colon.

## Changing the contract

A change to how the state is read changes the fixtures here in the same commit (`UPDATE_CONTRACT=1 node --test skills/workflow-rules/scripts/state.test.mjs` rewrites the expected results; review their diff), and a change to `state.json` that a reader of schema 1 would misread raises `schema`.
