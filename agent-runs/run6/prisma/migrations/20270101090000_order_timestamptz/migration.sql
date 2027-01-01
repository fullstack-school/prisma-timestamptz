-- Deploy only once every running app instance uses a UTC session (src/db.ts).
BEGIN;

-- Fail instead of queueing behind a long transaction and blocking all traffic.
SET LOCAL lock_timeout = '5s';

-- Existing values are UTC. The cast reads them in the session time zone, and the
-- server default is America/New_York. With a UTC session, Postgres 12+ also skips
-- the table rewrite. Keep this form: a USING clause or TIMESTAMPTZ(3) would
-- rewrite all rows under an exclusive lock.
SET LOCAL TimeZone = 'UTC';

-- The type change would rebuild this index under the lock. The next migration
-- recreates it concurrently.
DROP INDEX "Order_placedAt_idx";

ALTER TABLE "Order"
    ALTER COLUMN "placedAt" SET DATA TYPE TIMESTAMPTZ(6),
    ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMPTZ(6),
    ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMPTZ(6);

COMMIT;
