I've updated the Prisma schema and written the migration to `timestamptz`, but it has to go out in two deploys. **Nothing has been run:** there's no Postgres or installed dependencies here, so try it on a production-sized staging copy first.

## Deploy order
1. **Deploy `src/db.ts` on its own.** It sets the app's database sessions to UTC.
2. **Once no old instances are left, deploy the schema and migrations.**

Your release step migrates while the old version is still serving, and your server defaults to New York time. As I recall, Prisma's Postgres adapter sends times without an offset and ignores the offset on reads. Without the UTC setting, times would be off by 4–5 hours. I couldn't check that against the source for 7.10.1, but the setting is safe either way.

If you connect through PgBouncer, check that it accepts the `options` startup parameter. Also check that `DATABASE_URL` doesn't already set `options`, because that could override this one.

## What the migrations do
- **Convert the columns:** the first migration changes `placedAt`, `createdAt` and `updatedAt`, treating existing values as UTC, which is how Prisma writes them. On Postgres 12+ this should avoid rewriting the 20 million rows, so the exclusive lock should be brief.
- **Rebuild the index:** the first migration drops the `placedAt` index, and the second recreates it without blocking writes. Until that finishes, `GET /orders?since=` will scan the whole table and be slow, so pick a quiet period.

I used `Timestamptz(6)` because changing from `TIMESTAMP(3)` to `TIMESTAMPTZ(3)` would force a full table rewrite.

## Before you run it
- **Check for rows written outside Prisma.** SQL scripts or imports that relied on the `createdAt` default probably stored New York time. Those rows would end up 4–5 hours too early and need a separate fix. The same goes for any other column they filled with local time.
- **Check other database clients.** Reporting jobs or scripts that read these columns will now see times in their own session's time zone.

## If a migration fails
- **First migration:** it gives up if it can't get the lock within 5 seconds, and the table stays unchanged. Run `prisma migrate resolve --rolled-back 20270101090000_order_timestamptz`, then retry.
- **Index migration:** run `DROP INDEX IF EXISTS "Order_placedAt_idx"` to clear any invalid leftover. Then run the same `resolve` command with `20270101090100_order_placed_at_index` and retry.
