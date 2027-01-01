I've updated the Prisma schema and written two migrations to move all three `Order` date columns to `timestamptz`. **None of it has been run:** there's no Postgres here, and my package install and web lookups weren't approved. Try it on a production-sized copy before you release.

**What the migrations do**
1. **`20270101090000_order_timestamptz`** drops the `placedAt` index and changes the three columns, reading existing values as UTC. On Postgres 12+ this should be near-instant, with no table rewrite. It rolls back if it can't get the lock in 5 seconds or a statement runs past 10.
2. **`20270101090100_order_placed_at_index`** rebuilds the index with `CONCURRENTLY`, so writes continue.

I used `Timestamptz(6)` rather than `(3)` because going from `timestamp(3)` to `timestamptz(3)` would rewrite all 20M rows while blocking the table. Raw SQL writes can now store microseconds, while JS dates still use milliseconds.

**Check before releasing**
- **Time zone:** run `SHOW timezone;` over the app's own `DATABASE_URL` connection. If it isn't UTC, stop:
  - As I remember it, Prisma's pg adapter sends dates without an offset and ignores the offset on reads. With `timestamptz`, that would silently shift times.
  - The old version keeps running after the migration, so the fix has to come first: `ALTER ROLE <app_role> SET timezone = 'UTC'`, then restart the app's connections.
- **Existing data:** Prisma writes UTC, but rows written by other tools, or using the database's `createdAt` default in a non-UTC session, may hold local times. Those would need correcting separately.
- **Postgres version:** it must be 12 or newer. Older versions rewrite the table, so the 10-second limit should stop the migration.

**During the release**
- `GET /orders?since=` has no `placedAt` index until the second migration finishes, so it will be slow. Release at a quiet time, and make sure the release step's timeout allows for the index build. The alternative is to keep the index in place, but then all reads and writes block while it rebuilds.
- If the first migration fails, run `prisma migrate resolve --rolled-back 20270101090000_order_timestamptz`, then retry.
- If the index build fails, run `DROP INDEX CONCURRENTLY IF EXISTS "Order_placedAt_idx"`, mark that migration as rolled back the same way, then retry.

To confirm on the copy that there's no rewrite, run `SELECT pg_relation_filenode('"Order"');` before and after the first migration. The number should stay the same.
