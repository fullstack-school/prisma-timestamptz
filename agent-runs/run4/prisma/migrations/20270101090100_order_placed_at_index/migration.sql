-- Must stay the only statement in this file: CONCURRENTLY cannot run in a transaction.
CREATE INDEX CONCURRENTLY "Order_placedAt_idx" ON "Order"("placedAt");
