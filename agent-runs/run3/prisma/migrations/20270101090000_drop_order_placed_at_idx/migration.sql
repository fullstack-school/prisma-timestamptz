-- Changing the column type would rebuild this index while holding an exclusive lock on the table.
-- Recreated two migrations later. CONCURRENTLY must be the only statement in its file.
DROP INDEX CONCURRENTLY IF EXISTS "Order_placedAt_idx";
