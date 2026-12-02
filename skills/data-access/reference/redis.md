# Redis

Read with `SKILL.md`, for code that touches Redis or Valkey: cache, sessions, rate limits, locks, queues, counters. Redis runs commands one at a time: a slow command blocks every client.

## What Redis holds

Decide per use whether the data can be lost, because the configuration differs:

- **cache** — rebuildable: every key has a TTL, and eviction may remove keys under memory pressure;
- **sessions, queues, rate-limit counters, locks** — not rebuildable, or not without harm: no eviction, and persistence (AOF or RDB) configured where losing them on restart matters.

Do not mix both in one instance when the eviction policy would remove the second kind: `maxmemory` with `allkeys-lru` or `allkeys-lfu` for a cache instance, `noeviction` (the default) where keys must not disappear, with alerts on memory.

## Keys

- **Every cache key has a TTL**, set in the same command as the value (`SET key value EX 300`), never in a second command that may not run. Add jitter to TTLs of keys created together, so they do not expire together.
- **A prefix per application and environment** (`app:prod:user:42`). In a canovaccio project with `.canovaccio/isolation.json`, the prefix or the database number of development and tests comes from the slot (see `project-isolation`).
- **No big keys**: a hash, list, set or sorted set that grows without bound (all users, all events) makes every command on it slow and blocks Redis when it is deleted. Split by owner or time, cap lists (`LTRIM`), and delete big keys with `UNLINK`.

## Commands to avoid in application code

- `KEYS pattern` — scans the whole keyspace and blocks: `SCAN` with a cursor, or keep a set of the keys you need to find.
- O(N) commands on collections that grow: `HGETALL`, `SMEMBERS`, `LRANGE 0 -1`, `ZRANGE 0 -1` → `HSCAN`, `SSCAN`, ranges with a bound.
- `FLUSHALL`, `FLUSHDB` outside tests.

## Atomicity

- Counters and rate limits: `INCR` / `INCRBY` with `EXPIRE` set when the key is created (a Lua script or `SET key 0 EX n NX` before `INCR`), so a counter never lives forever.
- A lock: `SET lock:<name> <unique value> NX PX <ms>`, released by a Lua script that deletes only if the value matches. A lock in Redis is advisory and can expire while its holder still works: for invariants on money or stock, rely on the database's constraints and transactions, not on a Redis lock.
- Several commands that must apply together: `MULTI`/`EXEC` or a Lua script. With Redis Cluster, multi-key operations need their keys in one hash slot (`{user:42}:cart`, `{user:42}:total`).

## Caching

- Cache-aside: read the cache, on a miss read the database and write the cache with a TTL. Invalidate (delete the key) after the database commit, at every write path that changes the cached data; a cache with no invalidation point serves stale data until the TTL.
- **Stampede**: when a hot key that is expensive to rebuild expires, many requests rebuild it at once. Protect hot, expensive keys with a short lock around the rebuild or early refresh; not every key.
- Cache only what is measured or declared as slow or hot: see Over-engineering in `SKILL.md`.

## Queues and messages

- Pub/Sub delivers only to subscribers connected at that moment: no history, no retry. For work that must not be lost, Streams with consumer groups (`XADD`, `XREADGROUP`, `XACK`) or the job library the codebase uses.
- Cap streams (`XADD … MAXLEN ~ n`, or `XTRIM`) so they do not grow without bound.

## Connections

- Reuse one client or a pool per process; many clients multiplex commands over one connection (ioredis, StackExchange.Redis): do not open a connection per request.
- Set connect and command timeouts, and pipeline batches of commands instead of one round trip each.

## Diagnostics

- `SLOWLOG GET`, `LATENCY DOCTOR`.
- `redis-cli --bigkeys` and `--memkeys` for big keys, `MEMORY USAGE key`.
- `INFO memory` (used memory against `maxmemory`), `INFO stats` (`evicted_keys`, `keyspace_hits` and `keyspace_misses`).
