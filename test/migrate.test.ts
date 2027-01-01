import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createClient } from '../src/db.ts';
import { FORMS } from '../src/forms.ts';
import { filenode, PLACED_AT, stored } from '../src/orders.ts';
import { FAST, NEW_YORK, type Postgres, query, startPostgres, VERSIONS } from '../src/postgres.ts';
import { prisma7 } from '../src/prisma-cli.ts';
import { template, tryForm } from '../src/rewrite.ts';

for (const version of VERSIONS) {
  describe(`ways to write the migration on Postgres ${version}`, { concurrency: 3 }, () => {
    let server: Postgres;
    let old: string;
    before(async () => {
      server = await startPostgres(version, FAST);
      old = await template(server);
    });
    after(() => server.stop());

    for (const { name, sql, rewrites, hoursOff } of FORMS) {
      it(`${name}: ${rewrites ? 'rewrites' : 'leaves'} the table, old rows ${hoursOff ? `move ${hoursOff} h` : 'keep their instant'}`, async () => {
        const result = await tryForm(server, old, sql);
        assert.deepEqual(
          { rewrites: result.rewritten, hoursOff: result.hoursOff },
          { rewrites, hoursOff },
        );
      });
    }

    it("this repo's migrations keep every instant, rewrite nothing and leave a valid index", async () => {
      const url = await server.create(NEW_YORK, old);
      const node = await filenode(url);
      const { exit, output } = await prisma7('.', url, 'migrate', 'deploy');
      assert.equal(exit, 0, output);
      assert.equal(await filenode(url), node);
      const { type, rows } = await stored(url);
      assert.equal(type, 'timestamp(6) with time zone');
      assert.equal(rows.length, 1000);
      for (const { at } of rows) assert.deepEqual(at, PLACED_AT);
      const [index] = await query(
        url,
        `select indisvalid from pg_index where indexrelid = '"Order_placedAt_idx"'::regclass`,
      );
      assert.equal(index.indisvalid, true);

      const prisma = createClient(url);
      assert.deepEqual((await prisma.order.findFirstOrThrow()).placedAt, PLACED_AT);
      await prisma.$disconnect();
    });
  });
}
