-- On Postgres 12+ this changes only the catalog, with no table rewrite, provided that:
--   * the session time zone is UTC (this also makes existing values be read as UTC)
--   * there is no USING ... AT TIME ZONE clause
--   * the precision is 6; TIMESTAMPTZ(3) would rewrite the table
BEGIN;

SET LOCAL TimeZone = 'UTC';
-- Roll back instead of blocking traffic if the lock is busy or a rewrite starts.
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '10s';

-- The type change would rebuild this index while holding an exclusive lock.
-- The next migration recreates it concurrently.
DROP INDEX "Order_placedAt_idx";

ALTER TABLE "Order"
    ALTER COLUMN "placedAt" SET DATA TYPE TIMESTAMPTZ(6),
    ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMPTZ(6),
    ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMPTZ(6);

COMMIT;
