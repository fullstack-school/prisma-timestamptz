import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/client.ts';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  // Keep sessions in UTC so a timestamptz value sent or read without its offset can't shift.
  options: '-c timezone=UTC',
});
export const prisma = new PrismaClient({ adapter });
