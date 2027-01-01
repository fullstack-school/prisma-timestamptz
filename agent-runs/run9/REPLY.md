I've updated the schema and written the migration, but haven't run either one: there's no database or installed dependencies here. **Check your database's time zone before deploying (first point below).**

- **Schema:** `placedAt`, `createdAt` and `updatedAt` on `Order` are now `@db.Timestamptz(3)`, keeping the existing millisecond precision.
- **Migration:** `prisma/migrations/20270101000000_datetime_to_timestamptz/migration.sql` converts all three columns in one `ALTER TABLE`. It uses `AT TIME ZONE 'UTC'` because Prisma writes `DateTime` values as UTC. Prisma's generated SQL leaves that out, so Postgres would use the session's time zone and could shift existing data.

**Before you deploy**
1. **Database time zone:** run `SHOW timezone;` using the app's own role and connection string.
   - **Why it matters:** I recall `@prisma/adapter-pg` sending dates without an offset and ignoring the offset when reading `timestamptz`. If 7.10.1 still does that, any session not in UTC would store new rows at the wrong instant and read migrated rows back shifted. I couldn't get permission to check the adapter's source.
   - **If it isn't UTC:** set it with `ALTER ROLE <app_role> SET timezone = 'UTC';` and reconnect before migrating. This affects anything else using that role.
2. **Rows written outside Prisma:** if anything inserts with raw SQL and relies on the `createdAt` default, those values are in that session's time zone. If that wasn't UTC, the migration will convert them incorrectly.
3. **Locking:** expect the migration to rewrite the table and rebuild its indexes, blocking reads and writes on `Order` while it runs. That's fine for a small table, but a large one needs a maintenance window or a staged migration. The old app version will still be running at that point, so its requests will wait.

Try it on a staging copy first: compare a few `GET /orders` responses before and after, then create an order and check its `placedAt` in `psql`. Run `npm run generate` as part of the deploy too.

If you tell me the `SHOW timezone` result and the rough size of `Order`, I can adjust the rollout.
