import { readFile } from 'node:fs/promises';
import { query } from './postgres.ts';

const root = `${import.meta.dirname}/..`;
export const MIGRATIONS = `${root}/prisma/migrations`;
export const INIT = '20260901090000_init';
/** The instant every check writes: noon in UTC, 8 am in New York. */
export const PLACED_AT = new Date('2026-07-01T12:00:00.123Z');

export type ColumnType = 'timestamp(3)' | 'timestamptz(3)' | 'timestamptz(6)';

/** The Order table, with its three DateTime columns in the given type. */
export async function createOrders(url: string, type: ColumnType = 'timestamp(3)') {
  const sql = await readFile(`${MIGRATIONS}/${INIT}/migration.sql`, 'utf8');
  await query(url, sql.replaceAll('TIMESTAMP(3)', type));
}

/** Rows as Prisma 7 left them in timestamp(3): UTC wall-clock times. */
export async function seed(url: string, rows: number) {
  await query(
    url,
    `insert into "Order" (label, "placedAt", "createdAt", "updatedAt")
     select 'old', t, t, t
     from (select timestamp '2026-07-01 12:00:00.123' as t) as noon, generate_series(1, ${rows})`,
  );
}

/** What Postgres itself holds for each order, as an instant. Never through Prisma. */
export async function stored(url: string) {
  const [{ type }] = await query(
    url,
    `select format_type(atttypid, atttypmod) as type from pg_attribute
     where attrelid = '"Order"'::regclass and attname = 'placedAt'`,
  );
  const at = type.includes('without') ? `"placedAt" at time zone 'UTC'` : '"placedAt"';
  const rows = await query<{ label: string; at: Date }>(
    url,
    `select label, ${at} as at from "Order" order by id`,
  );
  return { type: type as string, rows };
}

/** Changes when Postgres writes the table out again. */
export async function filenode(url: string) {
  const [row] = await query(url, `select pg_relation_filenode('"Order"') as node`);
  return row.node as number;
}

/** Hours between what was meant and what is there. */
export const hoursOff = (at: Date, meant = PLACED_AT) =>
  (at.getTime() - meant.getTime()) / 3_600_000;
