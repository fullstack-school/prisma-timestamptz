The schema and migration for timestamptz are written, but nothing has been run. There's no Postgres here, and installing packages needed approval I didn't have. Try the migration on a copy of production first.

**What changed**
- **`prisma/schema.prisma`**: `placedAt`, `createdAt` and `updatedAt` on `Order` are now `@db.Timestamptz(3)`, which keeps the millisecond precision.
- **`prisma/migrations/20270101090000_datetime_to_timestamptz/migration.sql`**: converts all three columns in one `ALTER TABLE`, using `AT TIME ZONE 'UTC'`. Prisma stores UTC in these columns, so existing values keep the same instant whatever the database's time zone is.
- **`src/db.ts`** (an addition you didn't ask for): sets the app's database sessions to UTC. From memory, Prisma's `pg` adapter drops the offset when it sends and reads dates, which would shift timestamptz values in a non-UTC session. I couldn't confirm that for 7.10.1, but the setting does no harm either way.

**Before you deploy**
1. **Check the time zone:** run `SHOW timezone;` as the app's database user. Your migration runs before the new version starts, so the old version will briefly use the new columns without the UTC setting. If the result isn't UTC, deploy the `src/db.ts` change first, then the migration.
2. **Plan for the lock:** the migration blocks reads and writes on `Order` while it rewrites the table and rebuilds its indexes. That's fine for a small table, but use a quiet window for a large one.
3. **Check for other writers:** if scripts or manual SQL have inserted local times, or relied on the `createdAt` default in a non-UTC session, those rows would be converted incorrectly.
4. **Check your connection setup:** PgBouncer can reject the `options` setting I used in `src/db.ts`, and an `options=` parameter in `DATABASE_URL` may override it. In either case, run `ALTER ROLE <app_user> SET timezone = 'UTC'` instead; it applies to new connections only.

Also, `POST /orders` still parses `placedAt` with `new Date(...)`. A date-time sent without an offset is read in the server's local time zone, and this migration doesn't change that.
