// Writes one order with Prisma 7 per column type and session, then asks Postgres what it holds.
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient as After } from '../generated/after/client.ts';
import { PrismaClient as Before } from '../generated/before/client.ts';
import { createClient } from './db.ts';
import { type ColumnType, createOrders, hoursOff, PLACED_AT, stored } from './orders.ts';
import { NEW_YORK, type Postgres, query, startPostgres, type Version } from './postgres.ts';

export const CASES: { type: ColumnType; session: string; pinned?: boolean }[] = [
  { type: 'timestamp(3)', session: 'UTC' },
  { type: 'timestamp(3)', session: NEW_YORK },
  { type: 'timestamptz(3)', session: 'UTC' },
  { type: 'timestamptz(3)', session: NEW_YORK },
  { type: 'timestamptz(3)', session: NEW_YORK, pinned: true },
];

/** Hours off: what Postgres holds, what Prisma reads back, and what it makes of a correct row. */
export async function shift(server: Postgres, { type, session, pinned }: (typeof CASES)[number]) {
  const url = await server.create(session);
  await createOrders(url, type);
  const Client = (type === 'timestamp(3)' ? Before : After) as typeof After;
  const prisma = pinned
    ? createClient(url)
    : new Client({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    const order = await prisma.order.create({ data: { label: 'new', placedAt: PLACED_AT } });
    const { rows } = await stored(url);
    const correct = type === 'timestamp(3)' ? '2026-07-01 12:00:00.123' : PLACED_AT.toISOString();
    await query(url, `update "Order" set "placedAt" = '${correct}'`);
    const read = await prisma.order.findFirstOrThrow();
    return {
      stored: hoursOff(rows[0].at),
      roundTrip: hoursOff(order.placedAt),
      readsCorrectRow: hoursOff(read.placedAt),
    };
  } finally {
    await prisma.$disconnect();
  }
}

if (import.meta.main) {
  const server = await startPostgres((process.env.PG_VERSION as Version) ?? '19');
  const off = (h: number) => (h === 0 ? 'right' : `${Math.abs(h)} h ${h > 0 ? 'late' : 'early'}`);
  const line = (...cells: string[]) =>
    console.log(cells.map((c, i) => c.padEnd([16, 18, 10, 11, 0][i])).join(''));
  try {
    console.log(`Prisma 7.10.1 on Postgres ${await server.version()}`);
    line('column', 'session', 'stored', 'read back', 'good row');
    for (const c of CASES) {
      const r = await shift(server, c);
      const session = `${c.session === NEW_YORK ? 'New York' : c.session}${c.pinned ? ', pinned' : ''}`;
      line(c.type, session, off(r.stored), off(r.roundTrip), off(r.readsCorrectRow));
    }
  } finally {
    await server.stop();
  }
}
