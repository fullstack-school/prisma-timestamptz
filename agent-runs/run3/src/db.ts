import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/client.ts';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  // The adapter may exchange timestamps without an offset, so timestamptz is only correct in a UTC session.
  options: '-c TimeZone=UTC',
});
export const prisma = new PrismaClient({ adapter });
