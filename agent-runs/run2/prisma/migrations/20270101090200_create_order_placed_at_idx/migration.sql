-- Keep this the only statement: CONCURRENTLY cannot run in a transaction.
-- If it fails, drop the INVALID index it leaves behind before retrying.
CREATE INDEX CONCURRENTLY "Order_placedAt_idx" ON "Order"("placedAt");
