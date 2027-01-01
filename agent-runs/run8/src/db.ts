import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/client.ts';

// The adapter exchanges DateTimes as UTC wall-clock text without an offset, and
// Postgres reads that in the session's time zone for timestamptz columns.
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  options: '-c TimeZone=UTC',
});
export const prisma = new PrismaClient({ adapter });
