import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/client.ts';

// The server defaults to America/New_York. The adapter exchanges DateTimes as UTC
// wall-clock text, so timestamptz values would shift unless the session is in UTC.
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  options: '-c TimeZone=UTC',
});
export const prisma = new PrismaClient({ adapter });
