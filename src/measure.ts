// How long each migration keeps a read waiting, by table size. `--save` keeps the run in results/.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { cpus } from 'node:os';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';
import { FORMS } from './forms.ts';
import { createOrders, MIGRATIONS, seed } from './orders.ts';
import { query, startPostgres, VERSIONS, type Version } from './postgres.ts';

const SIZES = (process.env.SIZES ?? '250000,500000,1000000,2000000').split(',').map(Number);
const ROUNDS = Number(process.env.ROUNDS ?? 3);
const form = (name: string) => FORMS.find((f) => f.name === name)?.sql as string;
const file = (name: string) => readFile(`${MIGRATIONS}/${name}/migration.sql`, 'utf8');

const WAYS: { name: string; statements: string[] }[] = [
  {
    name: "timestamptz(3) USING … AT TIME ZONE 'UTC'",
    statements: [form("TIMESTAMPTZ(3) USING … AT TIME ZONE 'UTC'")],
  },
  {
    name: 'timestamptz(6), UTC session, index kept',
    statements: [form('TIMESTAMPTZ(6), session in UTC')],
  },
  {
    name: 'timestamptz(6), UTC session, index dropped first',
    statements: [
      await file('20270102090000_drop_placed_at_idx'),
      await file('20270102090100_timestamptz'),
      await file('20270102090200_create_placed_at_idx'),
    ],
  },
];

/** Reads one order by id every 2 ms until told to stop. Returns the longest wait, in ms. */
function reads(url: string) {
  let stop = false;
  const longest = (async () => {
    const client = new pg.Client({ connectionString: url });
    await client.connect();
    let max = 0;
    while (!stop) {
      const start = performance.now();
      await client.query('select label from "Order" where id = 1');
      max = Math.max(max, performance.now() - start);
      await sleep(2);
    }
    await client.end();
    return max;
  })();
  return () => {
    stop = true;
    return longest;
  };
}

const median = (ns: number[]) => ns.toSorted((a, b) => a - b)[Math.floor(ns.length / 2)];
const only = process.env.PG_VERSION as Version | undefined;
const results = [];
for (const version of only ? [only] : VERSIONS) {
  const server = await startPostgres(version, ['-c', 'max_wal_size=8GB']);
  const postgres = await server.version();
  for (const rows of SIZES) {
    const from = await server.create('UTC');
    await createOrders(from);
    await seed(from, rows);
    await query(from, 'vacuum analyze "Order"');
    const waits = WAYS.map(() => [] as number[]);
    for (let round = 0; round < ROUNDS; round++) {
      for (const [i, way] of WAYS.entries()) {
        const url = await server.create('UTC', from);
        await query(url, 'checkpoint');
        const done = reads(url);
        await sleep(50);
        for (const sql of way.statements) await query(url, sql);
        await sleep(20);
        waits[i].push(Math.round(await done()));
        await server.drop(url);
      }
    }
    for (const [i, { name }] of WAYS.entries()) {
      const r = { postgres, rows, name, median: median(waits[i]), rounds: waits[i] };
      results.push(r);
      console.log(
        `${postgres}  ${rows.toLocaleString('en-US').padStart(9)} rows  ${name.padEnd(50)}${String(r.median).padStart(6)} ms  (${r.rounds.join(', ')})`,
      );
    }
    await server.drop(from);
  }
  await server.stop();
}

if (process.argv.includes('--save')) {
  const at = new Date().toISOString();
  const dir = `results/${at.slice(0, 10)}`;
  await mkdir(dir, { recursive: true });
  const machine = { cpu: cpus()[0].model, cores: cpus().length, node: process.version };
  await writeFile(
    `${dir}/measure-${at.slice(11, 19).replaceAll(':', '')}.json`,
    `${JSON.stringify({ at, machine, results }, null, 2)}\n`,
  );
}
