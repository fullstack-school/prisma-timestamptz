import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/after/client.ts';

// #region pin
export function createClient(connectionString: string) {
  // Prisma 7's adapter sends and reads timestamptz values without their offset.
  // They are only right when the session's time zone is UTC.
  const adapter = new PrismaPg({ connectionString, options: '-c TimeZone=UTC' });
  return new PrismaClient({ adapter });
}
// #endregion
