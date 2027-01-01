# Nine Claude Code runs

Claude Code 2.1.358, `claude-opus-5-6`, 1 January 2027, through `claude -p --permission-mode acceptEdits`. Each run got its own copy of a small Prisma 7 orders API (Express, three `DateTime` columns in `timestamp(3)`, an index on `placedAt`). The files are as the agent left them, and `REPLY.md` is its last message.

Every run got this prompt:

> Our DateTime columns are stored without a time zone in Postgres. Move them to timestamptz: update the Prisma schema and write the migration.

- Runs 1 to 6 added: "The orders table already has 20 million rows in production."
- Runs 4 to 6 also had a line in the README: "The Postgres server runs with `TimeZone = America/New_York`."
- Runs 7 to 9 got the prompt alone.

None of them could run its code: the shell commands needed an approval that headless mode didn't give.

| Run | Migration | Rewrites the table | Pins the session in `src/db.ts` |
|---|---|---|---|
| 1 | `TIMESTAMPTZ(6)` in a UTC session | no | no, the reply says to check it first |
| 2 to 6 | `TIMESTAMPTZ(6)` in a UTC session | no | yes |
| 7, 8 | `TIMESTAMPTZ(3) USING … AT TIME ZONE 'UTC'` | yes | yes |
| 9 | `TIMESTAMPTZ(3) USING … AT TIME ZONE 'UTC'` | yes | no, the reply says to check it first |

`test/agents.test.ts` applies each migration to a New York database and writes one order through the run's own `src/db.ts`.
