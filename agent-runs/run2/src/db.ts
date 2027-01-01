import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/client.ts';

// The adapter drops UTC offsets on timestamptz values, so sessions must run in UTC.
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  options: '-c TimeZone=UTC',
});
export const prisma = new PrismaClient({ adapter });
