// Runs each way of writing the migration through `prisma migrate deploy` on a New York database.
import { FORMS } from './forms.ts';
import { filenode, hoursOff, seed, stored } from './orders.ts';
import { NEW_YORK, type Postgres, startPostgres, type Version } from './postgres.ts';
import { project } from './prisma-cli.ts';

/** A migrated database with 1,000 old orders, to copy for each form. */
export async function template(server: Postgres) {
  const app = await project();
  const url = await server.create('UTC');
  const { exit, output } = await app.deploy(url);
  await app.remove();
  if (exit !== 0) throw new Error(output);
  await seed(url, 1000);
  return url;
}

export async function tryForm(server: Postgres, from: string, sql: string) {
  const url = await server.create(NEW_YORK, from);
  const app = await project();
  try {
    await app.addMigration('20270102090100_timestamptz', sql);
    const node = await filenode(url);
    const { exit, output } = await app.deploy(url);
    if (exit !== 0) throw new Error(output);
    const { rows, type } = await stored(url);
    return { rewritten: node !== (await filenode(url)), hoursOff: hoursOff(rows[0].at), type };
  } finally {
    await app.remove();
  }
}

if (import.meta.main) {
  const server = await startPostgres((process.env.PG_VERSION as Version) ?? '19');
  try {
    console.log(`Postgres ${await server.version()}, database set to ${NEW_YORK}`);
    console.log(`${'migration'.padEnd(44)}${'table'.padEnd(12)}old rows`);
    const from = await template(server);
    for (const { name, sql } of FORMS) {
      const r = await tryForm(server, from, sql);
      const rows = r.hoursOff === 0 ? 'kept' : `moved ${r.hoursOff} h`;
      console.log(
        `${name.padEnd(44)}${(r.rewritten ? 'rewritten' : 'untouched').padEnd(12)}${rows}`,
      );
    }
  } finally {
    await server.stop();
  }
}
