import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, describe, it } from 'node:test';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/after/client.ts';
import { createOrders, stored } from '../src/orders.ts';
import { FAST, NEW_YORK, type Postgres, query, startPostgres, VERSIONS } from '../src/postgres.ts';

const HOUR = 3_600_000;
/** Every half hour of 2026. */
const YEAR = Array.from(
  { length: 365 * 48 },
  (_, i) => new Date(Date.UTC(2026, 0, 1) + i * (HOUR / 2)),
);

for (const version of VERSIONS) {
  describe(`repairing rows Prisma 7 stored from a New York session, Postgres ${version}`, () => {
    let server: Postgres;
    before(async () => {
      server = await startPostgres(version, FAST);
    });
    after(() => server.stop());

    it('repair.sql restores all of 2026 except the hour New York skips in March', async () => {
      const url = await server.create(NEW_YORK);
      await createOrders(url, 'timestamptz(3)');
      const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
      await prisma.order.createMany({
        data: YEAR.map((placedAt) => ({ label: placedAt.toISOString(), placedAt })),
      });
      await prisma.$disconnect();

      const wrong = async () =>
        (await stored(url)).rows.filter((r) => r.at.toISOString() !== r.label);
      assert.equal((await wrong()).length, YEAR.length, 'every row is stored wrong');

      await query(url, await readFile('repair.sql', 'utf8'));
      const left = await wrong();
      assert.deepEqual(
        left.map((r) => r.label),
        ['2026-03-08T02:00:00.000Z', '2026-03-08T02:30:00.000Z'],
      );
      for (const r of left) assert.equal(r.at.getTime() - Date.parse(r.label), HOUR);
    });
  });
}
