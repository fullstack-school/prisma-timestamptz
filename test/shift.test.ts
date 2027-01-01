import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/after/client.ts';
import { createClient } from '../src/db.ts';
import { createOrders, PLACED_AT, stored } from '../src/orders.ts';
import { FAST, NEW_YORK, type Postgres, query, startPostgres, VERSIONS } from '../src/postgres.ts';
import { CASES, shift } from '../src/shift.ts';

for (const version of VERSIONS) {
  describe(`Prisma 7.10.1 and the session's time zone on Postgres ${version}`, () => {
    let server: Postgres;
    before(async () => {
      server = await startPostgres(version, FAST);
    });
    after(() => server.stop());

    for (const c of CASES) {
      const broken = c.type === 'timestamptz(3)' && c.session === NEW_YORK && !c.pinned;
      const where = `${c.type}, ${c.session}${c.pinned ? ', pinned to UTC' : ''}`;
      it(`${where}: ${broken ? 'stored 4 h late, read back as if it were right' : 'right'}`, async () => {
        const right = { stored: 0, roundTrip: 0, readsCorrectRow: 0 };
        const wrong = { stored: 4, roundTrip: 0, readsCorrectRow: -4 };
        assert.deepEqual(await shift(server, c), broken ? wrong : right);
      });
    }

    // #region roundTrip
    it('a round trip through Prisma passes while Postgres holds the wrong hour', async () => {
      const url = await server.create(NEW_YORK);
      await createOrders(url, 'timestamptz(3)');
      const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
      const { id } = await prisma.order.create({ data: { label: 'new', placedAt: PLACED_AT } });
      const order = await prisma.order.findUniqueOrThrow({ where: { id } });
      await prisma.$disconnect();

      assert.equal(order.placedAt.toISOString(), '2026-07-01T12:00:00.123Z'); // passes
      const { rows } = await stored(url); // asks Postgres, not Prisma
      assert.equal(rows[0].at.toISOString(), '2026-07-01T16:00:00.123Z'); // four hours late
    });
    // #endregion

    it('raw SQL against now() is off in a New York session with timestamp(3), and right when pinned', async () => {
      const url = await server.create(NEW_YORK);
      await createOrders(url, 'timestamp(3)');
      const count = async (prisma: PrismaClient) => {
        await prisma.order.deleteMany();
        await prisma.order.create({ data: { label: 'new', placedAt: new Date() } });
        const [row] = await prisma.$queryRaw<{ n: number }[]>`
          select count(*)::int as n from "Order"
          where "placedAt" between now() - interval '5 minutes' and now() + interval '5 minutes'`;
        await prisma.$disconnect();
        return row.n;
      };
      const unpinned = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
      assert.equal(await count(unpinned), 0);
      assert.equal(await count(createClient(url)), 1);
    });

    it('with precision 6, a row raw SQL inserted keeps microseconds that Prisma cannot match', async () => {
      const url = await server.create('UTC');
      await createOrders(url, 'timestamptz(6)');
      await query(
        url,
        `insert into "Order" (label, "placedAt", "updatedAt")
         values ('raw', '2026-07-01 12:00:00.123456+00', now())`,
      );
      const prisma = createClient(url);
      const { placedAt } = await prisma.order.findFirstOrThrow();
      assert.equal(placedAt.toISOString(), '2026-07-01T12:00:00.123Z');
      assert.equal(await prisma.order.count({ where: { placedAt } }), 0);
      await prisma.$disconnect();
    });
  });
}
