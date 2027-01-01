I've updated the Prisma schema and written the migration to avoid rewriting the 20M-row table. **None of it has been run**: there's no Postgres here, and package installs and web access weren't approved. Test it on a production-sized staging copy first.

## What changed
- **Schema:** `placedAt`, `createdAt` and `updatedAt` are now `@db.Timestamptz(6)`.
- **Migrations:** there are three, because Postgres needs each `CONCURRENTLY` statement in its own file:
  1. Drop the `placedAt` index concurrently. Otherwise the type change would rebuild it while blocking all reads and writes.
  2. Change the three column types with the session set to UTC. On Postgres 12+ this should only touch metadata. It gives up after 5 seconds if it can't get the table lock.
  3. Recreate the index concurrently.
- **`src/db.ts`:** app connections are now pinned to UTC. From memory, Prisma's `pg` adapter sends and reads timestamps without honouring the offset, so a non-UTC session would silently shift times.

Keep the precision at 6 and don't add `USING ... AT TIME ZONE 'UTC'`. Either `TIMESTAMPTZ(3)` or that clause would force a full table rewrite under an exclusive lock.

## Before production
1. **Check the app's session time zone:** run `SHOW timezone` as the app's database user. If it isn't UTC, deploy the `src/db.ts` change in an earlier release. Your migrations run before the new version starts, so the old version would otherwise write shifted times in between.
2. **Check that existing values are UTC:** Prisma writes UTC, but rows from raw SQL or other tools in a non-UTC session may not be. The migration would mislabel those.
3. **Check for PgBouncer:** it can reject the `options` setting I added. If you use it, run `ALTER ROLE <app_role> SET timezone = 'UTC'` instead, then reconnect.
4. **Confirm there's no rewrite on staging:** `SELECT pg_relation_filenode('"Order"');` should return the same number before and after the second migration.

## During the release
- **Slower reads:** `GET /orders?since=...` will scan the whole table until the index is back, so release at a quiet time. Make sure your release step's timeout allows for the index build.
- **If the type change hits the lock timeout:** the index will already be gone. Run `npx prisma migrate resolve --rolled-back 20270101090100_order_timestamptz`, then deploy again promptly.
- **If the index build fails:** run `DROP INDEX CONCURRENTLY IF EXISTS "Order_placedAt_idx"`, mark `20270101090200_recreate_order_placed_at_idx` as rolled back the same way, and redeploy.
