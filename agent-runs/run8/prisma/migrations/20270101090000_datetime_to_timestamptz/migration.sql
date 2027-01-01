-- Prisma wrote these columns as UTC wall-clock times, so read them as UTC
-- explicitly. Without USING, Postgres would apply the session's time zone.
-- AlterTable
ALTER TABLE "Order"
    ALTER COLUMN "placedAt" SET DATA TYPE TIMESTAMPTZ(3) USING "placedAt" AT TIME ZONE 'UTC',
    ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMPTZ(3) USING "createdAt" AT TIME ZONE 'UTC',
    ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMPTZ(3) USING "updatedAt" AT TIME ZONE 'UTC';
