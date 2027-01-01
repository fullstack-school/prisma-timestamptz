-- Deploy the UTC session setting in src/db.ts before running this migration.
BEGIN;

-- Fail rather than queue behind a long transaction and block all traffic.
SET LOCAL lock_timeout = '5s';

-- Existing values are UTC wall-clock times, but the server default is
-- America/New_York. The implicit cast uses the session zone, so it must be UTC.
-- On Postgres 12+ this also lets the type change skip the table rewrite. Adding
-- USING ... AT TIME ZONE 'UTC', or using TIMESTAMPTZ(3), would force a rewrite.
SET LOCAL TIME ZONE 'UTC';

-- The type change would rebuild this index while holding an exclusive lock.
-- The next migration recreates it concurrently.
DROP INDEX "Order_placedAt_idx";

ALTER TABLE "Order"
    ALTER COLUMN "placedAt" SET DATA TYPE TIMESTAMPTZ(6),
    ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMPTZ(6),
    ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMPTZ(6);

COMMIT;

-- Changing a column's type discards its planner statistics.
ANALYZE "Order";
