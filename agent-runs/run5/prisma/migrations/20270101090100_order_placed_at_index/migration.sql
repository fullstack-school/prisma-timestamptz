-- Keep this as the only statement: CONCURRENTLY cannot run in a transaction,
-- and Postgres runs a multi-statement migration file as one.
CREATE INDEX CONCURRENTLY "Order_placedAt_idx" ON "Order"("placedAt");
