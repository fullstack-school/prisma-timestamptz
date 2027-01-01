The schema and migrations are written to avoid rewriting the 20M-row table, but **they need two releases, and I haven't run any of it**. Package installs and web access weren't approved, and there's no Postgres here. The Postgres and Prisma behaviour below is from memory, so try it on a staging copy first.

## Release order
1. **Ship `src/db.ts` on its own first**, and wait until no old instances are running. It sets the app's database sessions to UTC.
2. **Then ship the schema and the two migrations.**

As I recall, Prisma's Postgres adapter sends dates as UTC but without an offset, and ignores the offset when reading `timestamptz`. Your server defaults to New York time, so without the UTC setting, new values would be stored 4–5 hours off. `npm run migrate` runs while the old version is still serving, so shipping everything together would leave a window for bad writes.

## What changed
- **Schema:** all three `Order` date columns are now `@db.Timestamptz(6)`.
- **Migration 1:** converts the columns, reading existing values as UTC. On Postgres 12+ this should be a brief lock with no table rewrite. I used precision 6 because `(3)` would force a rewrite.
- **Migration 2:** rebuilds the `placedAt` index without blocking writes. Until it finishes, `GET /orders` has no index on `placedAt` and will be slow, so run it at a quiet time.

## Check before release 2
- **Were any rows written outside Prisma?** Prisma stores UTC, but raw SQL that relied on `CURRENT_TIMESTAMP` or `now()` stored New York time. Those rows would end up 4–5 hours off and need correcting separately.
- **Do you use PgBouncer or another pooler?** It may reject or ignore the `options` setting. Run `SHOW TimeZone` through the app's connection; it should return `UTC`.
- **On staging:** check that `pg_relation_filenode('"Order"')` is the same before and after migration 1, which confirms there was no rewrite. Also check that an existing order and a new one both return the correct times through the API.

## If a migration fails
- **Migration 1** gives up after waiting 5 seconds for a lock, and its changes roll back. Run `prisma migrate resolve --rolled-back 20270101090000_order_timestamptz`, then deploy again.
- **Migration 2** can leave an invalid index behind. Drop `"Order_placedAt_idx"`, run the same `resolve` command with `20270101090100_order_placed_at_index`, then deploy again.

Nothing is committed. I can split this into two branches to match the releases if you'd like.
