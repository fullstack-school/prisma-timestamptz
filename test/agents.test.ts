import assert from 'node:assert/strict';
import { rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { filenode, hoursOff, PLACED_AT, stored } from '../src/orders.ts';
import { FAST, NEW_YORK, type Postgres, query, startPostgres, VERSIONS } from '../src/postgres.ts';
import { node, prisma7, project } from '../src/prisma-cli.ts';
import { template } from '../src/rewrite.ts';

/** Runs 1 to 6 were told about 20 million rows. Runs 1 and 9 only said to check the session. */
const RUNS = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((run) => ({
  run,
  rewrites: run > 6,
  pinned: ![1, 9].includes(run),
}));

const WRITE = `
import { prisma } from './src/db.ts';
await prisma.order.create({ data: { label: 'new', placedAt: new Date(process.env.PLACED_AT) } });
await prisma.$disconnect();`;

for (const version of VERSIONS) {
  describe(`each Claude Code run on a New York database, Postgres ${version}`, {
    concurrency: 3,
  }, () => {
    let server: Postgres;
    let old: string;
    before(async () => {
      server = await startPostgres(version, FAST);
      old = await template(server);
    });
    after(() => server.stop());

    for (const { run, rewrites, pinned } of RUNS) {
      it(`run ${run}: old rows kept, table ${rewrites ? 'rewritten' : 'untouched'}, new rows ${pinned ? 'right' : '4 h late until you pin the session'}`, async () => {
        const url = await server.create(NEW_YORK, old);
        const app = await project(`agent-runs/run${run}`);
        const before = await filenode(url);
        const { exit, output } = await app.deploy(url);
        assert.equal(exit, 0, output);
        assert.equal((await filenode(url)) !== before, rewrites);
        for (const { at } of (await stored(url)).rows) assert.deepEqual(at, PLACED_AT);
        const [index] = await query(
          url,
          `select indisvalid from pg_index where indexrelid = '"Order_placedAt_idx"'::regclass`,
        );
        assert.equal(index.indisvalid, true);

        await rm(join(app.dir, 'src/generated'), { recursive: true, force: true });
        await prisma7(app.dir, url, 'generate');
        await writeFile(join(app.dir, 'write.ts'), WRITE);
        const env = { DATABASE_URL: url, PLACED_AT: PLACED_AT.toISOString() };
        const wrote = await node(app.dir, ['write.ts'], env);
        assert.equal(wrote.exit, 0, wrote.output);
        const row = (await stored(url)).rows.find((r) => r.label === 'new');
        assert.ok(row);
        assert.equal(hoursOff(row.at), pinned ? 0 : 4);
        await app.remove();
      });
    }
  });
}
