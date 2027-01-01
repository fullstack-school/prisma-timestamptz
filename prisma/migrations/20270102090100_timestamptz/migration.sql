-- The old values are UTC. With the session in UTC and precision 6, Postgres changes only the catalog.
-- TIMESTAMPTZ(3), or USING … AT TIME ZONE 'UTC', would rewrite the table under the same lock.
BEGIN;
SET LOCAL TimeZone = 'UTC';
SET LOCAL lock_timeout = '5s';

ALTER TABLE "Order"
  ALTER COLUMN "placedAt" SET DATA TYPE TIMESTAMPTZ(6),
  ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMPTZ(6),
  ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMPTZ(6);
COMMIT;

-- Changing a column's type removes its planner statistics.
ANALYZE "Order";
