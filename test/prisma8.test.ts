import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, describe, it } from 'node:test';
import {
  type ColumnType,
  createOrders,
  filenode,
  hoursOff,
  PLACED_AT,
  stored,
} from '../src/orders.ts';
import { FAST, NEW_YORK, type Postgres, query, startPostgres, VERSIONS } from '../src/postgres.ts';
import { prisma8 } from '../src/prisma8.ts';

const FIELDS = ['createdAt', 'placedAt', 'updatedAt'];
const answer = (flag: string) => FIELDS.flatMap((f) => [flag, `Order.${f}`]);

for (const version of VERSIONS) {
  describe(`Prisma 8 on the same columns, New York database, Postgres ${version}`, {
    concurrency: 3,
  }, () => {
    let server: Postgres;
    before(async () => {
      server = await startPostgres(version, FAST);
    });
    after(() => server.stop());

    const database = async (type: ColumnType) => {
      const url = await server.create(NEW_YORK);
      await createOrders(url, type);
      const at = `'2026-07-01 12:00:00.123${type === 'timestamp(3)' ? '' : '+00'}'`;
      await query(
        url,
        `insert into "Order" (label, "placedAt", "updatedAt") values ('old', ${at}, ${at})`,
      );
      return url;
    };

    for (const [type, schema] of [
      ['timestamp(3)', 'before/schema.prisma'],
      ['timestamptz(6)', 'prisma/schema.prisma'],
    ] as const) {
      it(`the upgrade leaves ${type} alone, and old and new rows are right with no pin`, async () => {
        const url = await database(type);
        const app = await prisma8(url, await readFile(schema, 'utf8'));
        const before = { node: await filenode(url), type: (await stored(url)).type };
        const { exit, output } = await app.upgrade();
        assert.equal(exit, 0, output);
        assert.match(output, /\(no operations\)/);
        assert.deepEqual({ node: await filenode(url), type: (await stored(url)).type }, before);

        const noon = PLACED_AT.toISOString();
        assert.deepEqual(await app.orders(), { old: noon, fresh: noon });
        for (const { at } of (await stored(url)).rows) assert.deepEqual(at, PLACED_AT);
        await app.remove();
      });
    }

    it("changing the field to Prisma 8's DateTime asks first, and --delete moves old rows by 4 h", async () => {
      const url = await database('timestamp(3)');
      const app = await prisma8(url, await readFile('before/schema.prisma', 'utf8'));
      await app.upgrade();
      await app.adoptDateTime();
      const plan = (...flags: string[]) =>
        app.cli(['migration', 'plan', '--name', 'tz', ...flags], '8');

      const asked = await plan();
      assert.equal(asked.exit, 2);
      assert.match(asked.output, /CLI\.CONSENT_REQUIRED/);

      const node = await filenode(url);
      const cast = await plan(...answer('--delete'));
      assert.match(cast.output, /USING "placedAt"::timestamptz\(3\)/);
      const { exit, output } = await app.cli(['db', 'migrate'], '8');
      assert.equal(exit, 0, output);
      assert.equal(hoursOff((await stored(url)).rows[0].at), 4);
      assert.notEqual(await filenode(url), node);
      await app.remove();
    });

    it('--convert leaves a placeholder, and db migrate refuses to run it', async () => {
      const url = await database('timestamp(3)');
      const app = await prisma8(url, await readFile('before/schema.prisma', 'utf8'));
      await app.upgrade();
      await app.adoptDateTime();
      await app.cli(['migration', 'plan', '--name', 'tz', ...answer('--convert')], '8');
      const { exit, output } = await app.cli(['db', 'migrate'], '8');
      assert.equal(exit, 2);
      assert.match(output, /MIGRATION\.UNFILLED_PLACEHOLDER/);
      assert.equal((await stored(url)).type, 'timestamp(3) without time zone');
      await app.remove();
    });
  });
}
