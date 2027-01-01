# prisma-timestamptz

[![ci](https://github.com/fullstack-school/prisma-timestamptz/actions/workflows/ci.yml/badge.svg)](https://github.com/fullstack-school/prisma-timestamptz/actions/workflows/ci.yml) [![Node 24.7+](https://img.shields.io/badge/node-24.7%2B-2f6f4f)](https://nodejs.org) [![Article](https://img.shields.io/badge/article-fullstack.school-2f6f4f)](https://fullstack.school/prisma-datetime-timezone/) [![Open in Codespaces](https://img.shields.io/badge/open_in-Codespaces-24292f?logo=github&logoColor=white)](https://codespaces.new/fullstack-school/prisma-timestamptz)

What a Prisma `DateTime` holds in Postgres when the session isn't in UTC, and a migration from `timestamp(3)` to `timestamptz` that keeps every instant and doesn't rewrite the table.

<!-- run compare -->
```console
$ npm run -s shift
Prisma 7.10.1 on Postgres 19.0
column          session                   stored         read back          reads a correct row
timestamp(3)    UTC                       right          right              right
timestamp(3)    America/New_York          right          right              right
timestamptz(3)  UTC                       right          right              right
timestamptz(3)  America/New_York          4 h late       right              4 h early
timestamptz(3)  New York, pinned to UTC   right          right              right
```

## What it shows

Measured on 1 January 2027 on an AMD EPYC 7B13 (8 cores, 31 GB), Linux 6.12, Node 24.23.0, Prisma 7.10.1. Postgres 18.7 and 19.0 gave the same outcomes, and [`results/2027-01-01/`](results/2027-01-01) has every timing. The article is [Prisma 7 DateTime with timestamptz needs a UTC session timezone](https://fullstack.school/prisma-datetime-timezone/).

- On a New York session Prisma 7 stores a `timestamptz` 4 hours late and reads it back as if it were right, so a test that only uses Prisma passes.
- `timestamptz(3)` and `USING … AT TIME ZONE 'UTC'` both rewrite the table. `timestamptz(6)` in a UTC session doesn't.
- Nine Claude Code runs wrote this migration. The six that were told the table has 20 million rows avoided the rewrite; the three that weren't didn't.

The longest a read waited while the migration ran, the median of 3 rounds on Postgres 19.0:

| Rows | `timestamptz(3) USING …` | `timestamptz(6)`, index kept | `timestamptz(6)`, index dropped first |
|---|---|---|---|
| 250,000 | 459 ms | 77 ms | 3 ms |
| 500,000 | 909 ms | 147 ms | 3 ms |
| 1,000,000 | 1,790 ms | 277 ms | 2 ms |
| 2,000,000 | 3,677 ms | 626 ms | 2 ms |

`npm run measure` runs it again.

## Run it

Needs Node 24.11 or later (Prisma 8's floor on the 24 line). Postgres 18.7 and 19 come from the `embedded-postgres` package: no Docker.

```bash
git clone https://github.com/fullstack-school/prisma-timestamptz.git && cd prisma-timestamptz
npm install
npm test
```

Which ways of writing the migration rewrite the table, each one run through `prisma migrate deploy`:

<!-- run compare -->
```console
$ npm run -s rewrite
Postgres 19.0, database set to America/New_York
migration                                   table       old rows
TIMESTAMPTZ(3), as Prisma writes it         rewritten   moved 4 h
TIMESTAMPTZ(3) USING … AT TIME ZONE 'UTC'   rewritten   kept
TIMESTAMPTZ(6) USING … AT TIME ZONE 'UTC'   rewritten   kept
TIMESTAMPTZ(3), session in UTC              rewritten   kept
TIMESTAMPTZ(6), SET LOCAL with no BEGIN     rewritten   moved 4 h
TIMESTAMPTZ(6), session in UTC              untouched   kept
```

## Use it in your project

On Prisma 7, pin the session to UTC and deploy that first:

<!-- include: src/db.ts#pin -->
```ts
export function createClient(connectionString: string) {
  // Prisma 7's adapter drops the UTC offset in both directions,
  // so timestamptz is only right when the session runs in UTC.
  const options = '-c TimeZone=UTC';
  const adapter = new PrismaPg({ connectionString, options });
  return new PrismaClient({ adapter });
}
```

Then copy the three files in [`prisma/migrations/`](prisma/migrations) that start with `20270102`, with your tables and columns. If Prisma 7 already wrote to a `timestamptz` column from another zone, read [`repair.sql`](repair.sql) first.

## How it works

| File | What it does |
|---|---|
| [`src/db.ts`](src/db.ts) | The Prisma 7 client with its session pinned to UTC |
| [`prisma/migrations/`](prisma/migrations) | Drop the index, change the type, build the index again |
| [`repair.sql`](repair.sql) | Moves rows that were stored shifted back to their instant |
| [`src/shift.ts`](src/shift.ts) | Writes one order per column type and session, and asks Postgres what it holds |
| [`src/rewrite.ts`](src/rewrite.ts), [`src/forms.ts`](src/forms.ts) | Six ways to write the migration, and what each does to the table and the old rows |
| [`src/measure.ts`](src/measure.ts) | How long each one keeps a read waiting |
| [`prisma8/`](prisma8) | Prisma 8.0.2 on the same schema, in its own `node_modules` |
| [`agent-runs/`](agent-runs) | Nine migrations Claude Code wrote, as written |

## What the tests prove

Every test runs on Postgres 18.7 and on 19.

- `test/shift.test.ts`: each row of the table at the top; a round trip that passes while Postgres holds the wrong hour; raw SQL against `now()`; what precision 6 costs.
- `test/migrate.test.ts`: each of the six forms, and this repo's own migrations on 1,000 old rows.
- `test/repair.test.ts`: `repair.sql` restores every half hour of 2026 except the one hour New York's clocks skip in March.
- `test/prisma8.test.ts`: the upgrade leaves both column types alone and reads them right; Prisma 8 asks before it changes the type; `--delete` moves the old rows by 4 hours; `--convert` won't run until you fill it in.
- `test/agents.test.ts`: every agent's migration keeps the old rows, and which of them rewrite the table.

## Limits

- It tests `@prisma/adapter-pg`. Other adapters and other databases aren't covered.
- The migrations assume the old rows are UTC, which is what Prisma wrote. Rows from raw SQL may not be.
- The lock times come from a narrow table on one machine. A wider table takes longer to rewrite.
- The agent runs are nine samples from one model on one day.

MIT licence. Questions and corrections: [open an issue](https://github.com/fullstack-school/prisma-timestamptz/issues).
