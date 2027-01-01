import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/after/client.ts';

// #region pin
export function createClient(connectionString: string) {
  // Prisma 7's adapter drops the UTC offset in both directions,
  // so timestamptz is only right when the session runs in UTC.
  const options = '-c TimeZone=UTC';
  const adapter = new PrismaPg({ connectionString, options });
  return new PrismaClient({ adapter });
}
// #endregion
