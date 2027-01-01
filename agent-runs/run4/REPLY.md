I've updated the schema and written the migrations, but **ship the `src/db.ts` change in its own release first**. None of this has been run: I couldn't install Prisma or Postgres here. The notes below come from my knowledge of Postgres and the adapter, so rehearse it on a copy of production.

**What changed**
- **`prisma/schema.prisma`**: `placedAt`, `createdAt` and `updatedAt` are now `@db.Timestamptz(6)`.
- **`src/db.ts`**: database sessions are now pinned to UTC.
- **Migration 1**: drops the `placedAt` index, converts the three columns and runs `ANALYZE`.
- **Migration 2**: rebuilds the index with `CREATE INDEX CONCURRENTLY`, so writes continue.

**Why two releases**

The Prisma adapter sends UTC times without an offset and ignores the offset when reading. With `timestamptz` and your New York server setting, times would be off by 4–5 hours. `npm run migrate` runs while the old version is still live, so that version must already be using UTC sessions.

1. Deploy only `src/db.ts`. It's safe with the current columns.
2. Once no old instances remain, deploy the schema and migrations.

**Protecting the 20M rows**
- On Postgres 12+, a UTC session with precision 6 and no `USING` clause should avoid rewriting the table. `timestamptz(3)` would rewrite it under a full lock.
- Until migration 2 finishes, `GET /orders` has no `placedAt` index and will probably scan the table, so run this at a quiet time.
- If migration 1 can't get its lock within 5 seconds, it fails without changing anything. Run `prisma migrate resolve --rolled-back 20270101090000_timestamptz`, then retry.
- If the index build fails, drop the invalid index before you resolve and retry migration 2.

**Check before running**
- **Other writers:** the migration treats every stored value as UTC, which is how Prisma writes them. Rows inserted by raw SQL, including those using the `createdAt` default, may hold New York time and would end up 4–5 hours off. Has anything besides this app written to `Order`?
- **Other readers:** other clients of this table will see the new type, and non-UTC sessions will display times in their own zone.
- **PgBouncer:** if you use it, it may reject the `options` startup setting. In that case, set the role's default instead with `ALTER ROLE <app_role> SET timezone = 'UTC'`, then reconnect. Also check that `DATABASE_URL` doesn't set its own `options`, which would override this one.
- **Rehearsal:** run `SELECT pg_relation_filenode('"Order"');` before and after migration 1. The same number means no rewrite. Also compare a few orders through the API before and after.
