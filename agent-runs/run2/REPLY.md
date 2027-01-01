I've moved the three `Order` DateTime columns (`placedAt`, `createdAt`, `updatedAt`) to `timestamptz` in the Prisma schema and written the migrations. **None of it has been run.** There's no Postgres here, and installing one and web lookups were both declined. The Postgres and Prisma adapter behaviour below is from memory, so rehearse it on staging first.

**Migrations, in order**
1. **Drop the `placedAt` index** concurrently. Otherwise the type change would rebuild it while the table is locked.
2. **Change the three column types** in one `ALTER TABLE`, with the session set to UTC. On Postgres 12+ this should only update the catalog, with no rewrite of the 20M rows. It gives up after 5 seconds if it can't get the lock.
3. **Recreate the index** concurrently.
4. **Run `ANALYZE`**, because the type change discards the columns' planner statistics.

- **Precision:** I used `Timestamptz(6)` rather than `(3)`, because as far as I know, `(3)` would force a full rewrite under an exclusive lock.
- **UTC sessions:** I also changed `src/db.ts` to run database sessions in UTC. As I recall, the adapter ignores time zone offsets, so a non-UTC session would silently shift times.

**Before production**
- **Check the time zone:** run `SHOW timezone` as the app's database user. If it isn't UTC, deploy the `src/db.ts` change first, because your migrations run while the old version is still serving.
- **Confirm existing data is UTC:** Prisma writes UTC, but other scripts or raw SQL may not have. The migration treats every stored value as UTC.
- **Check for a rewrite on staging:** run `SELECT pg_relation_filenode('"Order"');` before and after step 2. If the number changes, the table was rewritten, so don't ship it.
- **Check your connection pooler:** older PgBouncer versions can reject the new `options` setting. If yours does, use `ALTER ROLE ... SET timezone = 'UTC'` instead.
- **Use a direct connection for migrations**, not a transaction-mode pooler.

**During the release**
- **Slow reads:** until the index is rebuilt, `GET /orders` will scan the whole table, so pick a quiet period.
- **If step 2 times out:** the index stays dropped and further deploys are blocked. Run `prisma migrate resolve --rolled-back 20270101090100_order_timestamptz`, then deploy again.
- **If step 3 fails:** drop the invalid index it leaves, mark `20270101090200_create_order_placed_at_idx` as rolled back the same way, then redeploy.
