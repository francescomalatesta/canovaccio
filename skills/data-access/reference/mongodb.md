# MongoDB

Read with `SKILL.md`, for code that touches MongoDB, directly or through an ODM such as Mongoose. The SQL terms of `SKILL.md` map to collections (tables), documents (rows) and fields (columns); its signals still apply.

## Modelling by access pattern

- **Embed** what is read together, owned by the parent and bounded (an order's lines, a user's settings). **Reference** what grows without bound, is shared, or is read on its own (a user's orders, a post's comments).
- **Never an array that grows without bound**: a document has a 16 MB limit, and every update rewrites and moves a growing document. Comments, events and history go to their own collection with a reference to the parent.
- Keep an invariant inside one document when you can (a cart and its total, a counter and its owner): single-document updates are atomic.

## Validation and constraints

- MongoDB enforces nothing unless told: add a `$jsonSchema` validator on each collection (`validationAction: "error"`) for the fields and types the code relies on, as well as the ODM schema, which other writers bypass.
- Uniqueness only through a unique index; with concurrent writes, a check before insert lets duplicates through. A partial unique index (`partialFilterExpression`) for uniqueness among active documents.

## Indexes

- **Every query on a growing or large collection is served by an index.** Compound order follows the ESR rule: fields compared by **E**quality first, then the **S**ort fields, then the **R**ange fields.
- An index on an array field is multikey; a compound index can contain at most one array field.
- A sort no index serves runs in memory and fails or spills past the memory limit.
- Regular expressions use an index only when anchored and case-sensitive (`/^abc/`); text search needs a text index or a search engine.
- **TTL indexes** (`expireAfterSeconds`) for retention of large collections (sessions, logs, notifications).
- Building an index on a populated collection holds an exclusive lock only at its start and end (4.2+), but loads the server; on large collections of a replica set, a rolling build is a decision for the spec.

## Writes and concurrency

- Atomic updates on one document: `$inc`, `$set` with the expected state in the filter (`{ _id, status: "pending" }`), `findOneAndUpdate` to read the result. Check `matchedCount` or the returned document.
- Upsert: `updateOne(filter, update, { upsert: true })` on a filter covered by a unique index; without it, concurrent upserts insert duplicates.
- Multi-document transactions need a replica set or a sharded cluster, are limited to 60 seconds by default and cost more: use them only when an invariant cannot live in one document.
- Write concern: the default is `majority` (5.0+); writing with `w: 1` or `w: 0` trades durability for speed and is a decision, not a default.
- Bulk writes with `bulkWrite` or `insertMany` in batches of bounded size, `ordered: false` when order does not matter.

## Queries

- `skip(n)` walks `n` documents: paginate by range on an indexed field (`{ _id: { $gt: lastId } }` with a sort on `_id`).
- Project only the fields needed; with Mongoose, `.lean()` for reads that do not need documents with behavior.
- **N+1**: `populate` or a `find` per document inside a loop. Use one `populate` on the whole result set, an `$in` query on the collected ids, or `$lookup` in an aggregation.
- `countDocuments` on large collections scans the matching documents: `estimatedDocumentCount` for the whole collection, or a capped count.
- Aggregations: put `$match` and `$sort` first, so they use indexes, and `$project` early.

## Schema changes

There is no DDL, but the shape of documents changes: write a migration script (the codebase's tool, such as `migrate-mongo`) that backfills in batches with `bulkWrite`, and make the code read both shapes until the backfill is done, or keep a `schemaVersion` field.

## Connections and timeouts

- One client per process, created at start-up: the driver keeps its own pool. A client per request exhausts connections.
- `maxTimeMS` on queries of hot paths and jobs.

## Diagnostics

- `explain("executionStats")`: warning signs are a `COLLSCAN` stage on a growing or large collection, `totalDocsExamined` far above `nReturned`, a `SORT` stage (in-memory sort).
- `setParameter: { notablescan: 1 }` makes every query without an index fail: useful on the test server, never in production.
- The profiler (`db.setProfilingLevel(1, { slowms: 100 })`) and `$indexStats` for unused indexes, meaningful only on a server that served real traffic.
