import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/client.ts';

// The adapter exchanges DateTime values as UTC without an offset, so the session
// must be UTC (the server default is America/New_York) or timestamptz values shift.
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  options: '-c TimeZone=UTC',
});
export const prisma = new PrismaClient({ adapter });
