-- Keep this the only statement in the file: CONCURRENTLY cannot run in a transaction.
-- If it fails, drop the invalid index before retrying.
CREATE INDEX CONCURRENTLY "Order_placedAt_idx" ON "Order"("placedAt");
