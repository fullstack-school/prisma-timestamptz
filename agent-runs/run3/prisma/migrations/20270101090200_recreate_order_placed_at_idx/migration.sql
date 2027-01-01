-- If this fails it can leave an INVALID index: drop that index before retrying.
CREATE INDEX CONCURRENTLY "Order_placedAt_idx" ON "Order"("placedAt");
