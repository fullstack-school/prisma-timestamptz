import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/client.ts';

// The adapter sends and reads DateTime values as UTC without using the offset, so
// timestamptz columns are only correct when the session time zone is UTC.
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  options: '-c TimeZone=UTC',
});
export const prisma = new PrismaClient({ adapter });
