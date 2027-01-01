-- Only for rows Prisma 7 wrote to timestamptz columns from a New York session.
UPDATE "Order" SET
  "placedAt"  = ("placedAt"  AT TIME ZONE 'America/New_York') AT TIME ZONE 'UTC',
  "createdAt" = ("createdAt" AT TIME ZONE 'America/New_York') AT TIME ZONE 'UTC',
  "updatedAt" = ("updatedAt" AT TIME ZONE 'America/New_York') AT TIME ZONE 'UTC';
