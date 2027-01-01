-- Existing values are UTC. With the session in UTC, Postgres 12+ makes this a catalog-only change.
-- Adding USING ... AT TIME ZONE 'UTC', or using TIMESTAMPTZ(3), would rewrite the whole table.
SET lock_timeout = '5s';
SET TimeZone = 'UTC';

ALTER TABLE "Order"
    ALTER COLUMN "placedAt" SET DATA TYPE TIMESTAMPTZ(6),
    ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMPTZ(6),
    ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMPTZ(6);

-- The next migration may share this session, and its index build must not hit the lock timeout.
RESET TimeZone;
RESET lock_timeout;
