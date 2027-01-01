I've moved all three `Order` DateTime columns to `timestamptz` in the schema and written the migration. **I haven't run any of it**: there's no Postgres here, and dependencies aren't installed. Nothing is committed.

**Changes**
- **`prisma/schema.prisma`**: `placedAt`, `createdAt` and `updatedAt` are now `@db.Timestamptz(3)`.
- **`prisma/migrations/20270101090000_datetime_to_timestamptz/migration.sql`**: converts the columns with `USING ... AT TIME ZONE 'UTC'`, so existing values keep the same instant whatever the server's time zone.
- **`src/db.ts`** (an addition you didn't ask for): sets the database session time zone to UTC. As I recall, the Prisma pg adapter sends dates without an offset and ignores the offset when reading. On a non-UTC session, `timestamptz` values would then be shifted. I couldn't open the 7.10.1 source to confirm this, but the setting is harmless if it isn't needed.

**Check before deploying**
1. **Database time zone:** run `SHOW TimeZone;` using the app's `DATABASE_URL`. Your migration runs before the new version starts, so the old version will briefly use the new columns without the UTC setting. If the result isn't UTC, release the `src/db.ts` change on its own first, then the migration. Otherwise, orders written in that window could be saved with the wrong time.
2. **Other writers:** the migration assumes existing values are UTC, which is what Prisma writes. If raw SQL, imports or other services wrote local times to this table, those rows need separate handling.
3. **Table size:** the migration rewrites `Order` and rebuilds its indexes, blocking reads and writes while it runs. If the table is large, schedule a quiet window or use a staged migration with new columns.
4. **Connection pooler:** if you use PgBouncer, check that it accepts the `options` startup parameter, as older versions can reject it. If yours does, use `ALTER ROLE <app_role> SET timezone = 'UTC'` instead.

Try it on a staging copy first: run `npm run migrate`, compare a few existing rows, then create and read back an order.
