const alter = (type: string, using = false) => {
  const columns = ['placedAt', 'createdAt', 'updatedAt'].map(
    (c) =>
      `ALTER COLUMN "${c}" SET DATA TYPE ${type}${using ? ` USING "${c}" AT TIME ZONE 'UTC'` : ''}`,
  );
  return `ALTER TABLE "Order"\n  ${columns.join(',\n  ')};\n`;
};
const inUtc = (sql: string) => `BEGIN;\nSET LOCAL TimeZone = 'UTC';\n${sql}COMMIT;\n`;

/** Ways to write the migration. `rewrites` and `hoursOff` are for a database set to New York. */
export const FORMS = [
  {
    name: 'TIMESTAMPTZ(3), as Prisma writes it',
    sql: alter('TIMESTAMPTZ(3)'),
    rewrites: true,
    hoursOff: 4,
  },
  {
    name: "TIMESTAMPTZ(3) USING … AT TIME ZONE 'UTC'",
    sql: alter('TIMESTAMPTZ(3)', true),
    rewrites: true,
    hoursOff: 0,
  },
  {
    name: "TIMESTAMPTZ(6) USING … AT TIME ZONE 'UTC'",
    sql: alter('TIMESTAMPTZ(6)', true),
    rewrites: true,
    hoursOff: 0,
  },
  {
    name: 'TIMESTAMPTZ(3), session in UTC',
    sql: inUtc(alter('TIMESTAMPTZ(3)')),
    rewrites: true,
    hoursOff: 0,
  },
  {
    name: 'TIMESTAMPTZ(6), SET LOCAL with no BEGIN',
    sql: `SET LOCAL TimeZone = 'UTC';\n${alter('TIMESTAMPTZ(6)')}`,
    rewrites: true,
    hoursOff: 4,
  },
  {
    name: 'TIMESTAMPTZ(6), session in UTC',
    sql: inUtc(alter('TIMESTAMPTZ(6)')),
    rewrites: false,
    hoursOff: 0,
  },
];
