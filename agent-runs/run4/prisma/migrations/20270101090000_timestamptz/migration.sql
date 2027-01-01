-- Existing values are UTC wall-clock times written by Prisma. The server runs in
-- America/New_York, so the conversion must happen with the session set to UTC.
--
-- Keep the exact form below: on Postgres 12+, a UTC session, no USING clause and
-- precision 6 together make this a catalog-only change. Adding USING, or using
-- TIMESTAMPTZ(3), rewrites the whole table under an ACCESS EXCLUSIVE lock.
BEGIN;

SET LOCAL TimeZone = 'UTC';
-- Fail instead of queueing behind a long transaction and blocking all traffic.
SET LOCAL lock_timeout = '5s';

-- The type change would otherwise rebuild this index while holding the lock.
-- The next migration recreates it concurrently.
DROP INDEX "Order_placedAt_idx";

ALTER TABLE "Order"
    ALTER COLUMN "placedAt" SET DATA TYPE TIMESTAMPTZ(6),
    ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMPTZ(6),
    ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMPTZ(6);

COMMIT;

-- Changing a column's type discards its planner statistics.
ANALYZE "Order";
