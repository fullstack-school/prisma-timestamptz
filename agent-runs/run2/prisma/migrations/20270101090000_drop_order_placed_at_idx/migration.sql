-- Dropped first so the type change does not rebuild it under an exclusive lock.
-- Keep this the only statement: CONCURRENTLY cannot run in a transaction.
DROP INDEX CONCURRENTLY IF EXISTS "Order_placedAt_idx";
