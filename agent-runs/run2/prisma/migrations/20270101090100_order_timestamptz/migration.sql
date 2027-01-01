-- Existing values are UTC. With the session in UTC, Postgres 12+ makes this a
-- catalog-only change. Two edits would force a full table rewrite under an
-- exclusive lock: adding USING ... AT TIME ZONE, or lowering the precision to (3).
SET TIME ZONE 'UTC';
-- Fail rather than queue behind a long transaction and block all traffic.
SET lock_timeout = '5s';

ALTER TABLE "Order"
    ALTER COLUMN "placedAt" TYPE TIMESTAMPTZ(6),
    ALTER COLUMN "createdAt" TYPE TIMESTAMPTZ(6),
    ALTER COLUMN "updatedAt" TYPE TIMESTAMPTZ(6);

-- Later migrations may share this session.
RESET lock_timeout;
RESET TIME ZONE;
