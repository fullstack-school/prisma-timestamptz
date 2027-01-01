import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import EmbeddedPostgres19 from 'embedded-postgres';
import EmbeddedPostgres18 from 'embedded-postgres-18';
import pg from 'pg';

export type Version = '18' | '19';
export const VERSIONS: Version[] = ['18', '19'];
/** For the tests: a throwaway server needn't survive a crash. */
export const FAST = ['-c', 'fsync=off', '-c', 'full_page_writes=off'];
export const NEW_YORK = 'America/New_York';

function freePort() {
  return new Promise<number>((resolve, reject) => {
    const server = createServer();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number };
      server.close(() => resolve(port));
    });
  });
}

/** Runs one query on its own connection and returns the rows. */
// biome-ignore lint/suspicious/noExplicitAny: rows of whatever the caller asked for
export async function query<T = any>(url: string, sql: string, params?: unknown[]) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return (await client.query(sql, params)).rows as T[];
  } finally {
    await client.end();
  }
}

/** A real Postgres server, no Docker. Tries again if the port is taken in between. */
export async function startPostgres(version: Version, flags: string[] = []): Promise<Postgres> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await startOnce(version, flags);
    } catch (err) {
      if (attempt >= 3) throw err;
    }
  }
}

async function startOnce(version: Version, flags: string[]) {
  const dir = await mkdtemp(join(tmpdir(), 'tz-pg-'));
  const port = await freePort();
  const Server = version === '18' ? EmbeddedPostgres18 : EmbeddedPostgres19;
  const server = new Server({
    databaseDir: join(dir, 'data'),
    user: 'postgres',
    password: 'postgres',
    port,
    persistent: false,
    postgresFlags: flags,
    onLog: () => {},
    onError: () => {},
  });
  try {
    await server.initialise();
    await server.start();
  } catch (err) {
    await rm(dir, { recursive: true, force: true });
    throw err;
  }
  const url = (db: string) => `postgres://postgres:postgres@127.0.0.1:${port}/${db}`;
  let count = 0;

  return {
    /** A new database whose sessions start in `timezone`, empty or copied from `template`. */
    async create(timezone: string, template?: string) {
      const name = `db_${++count}`;
      const from = template
        ? ` template ${new URL(template).pathname.slice(1)} strategy file_copy`
        : '';
      await query(url('postgres'), `create database ${name}${from}`);
      await query(url('postgres'), `alter database ${name} set timezone = '${timezone}'`);
      return url(name);
    },
    async drop(database: string) {
      const name = new URL(database).pathname.slice(1);
      await query(url('postgres'), `drop database ${name} with (force)`);
    },
    async version() {
      const [row] = await query(url('postgres'), 'show server_version');
      return row.server_version as string;
    },
    async stop() {
      await server.stop();
      await rm(dir, { recursive: true, force: true });
    },
  };
}

export type Postgres = Awaited<ReturnType<typeof startOnce>>;
