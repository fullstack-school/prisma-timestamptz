import { cp, readFile, symlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PLACED_AT } from './orders.ts';
import { node, project } from './prisma-cli.ts';

/** A Prisma 8 project on the same schema.prisma, in a throwaway folder. */
export async function prisma8(url: string, schema: string) {
  const source = `${import.meta.dirname}/../prisma8`;
  const app = await project();
  const dir = join(app.dir, 'prisma8');
  await cp(source, dir, { recursive: true, filter: (f) => !f.includes('node_modules') });
  await symlink(`${source}/node_modules`, join(dir, 'node_modules'));
  await writeFile(join(dir, 'prisma/schema.prisma'), schema);

  const env = { DATABASE_URL: url, PLACED_AT: PLACED_AT.toISOString() };
  const cli = (args: string[], contract = '7') =>
    node(dir, ['node_modules/prisma/dist/prisma.js', ...args], { ...env, CONTRACT: contract });
  return {
    cli,
    /** The steps in Prisma's upgrade guide, for an existing database. */
    async upgrade() {
      const steps = [
        ['contract', 'emit'],
        ['db', 'sign'],
        ['migration', 'plan', '--name', 'init'],
      ];
      for (const step of steps) {
        const { exit, output } = await cli(step);
        if (exit !== 0) throw new Error(output);
      }
      return cli(['db', 'migrate']);
    },
    /** Swaps the schema for Prisma 8's own syntax, with every field a plain `DateTime`. */
    async adoptDateTime() {
      const printed = join(dir, 'prisma/contract.prisma');
      await cli(['contract', 'print', '--output', 'prisma/contract.prisma']);
      const contract = await readFile(printed, 'utf8');
      await writeFile(printed, contract.replace(/DateTime\([^)]*\)/g, 'DateTime'));
      const { exit, output } = await cli(['contract', 'emit'], '8');
      if (exit !== 0) throw new Error(output);
    },
    async orders() {
      const { output } = await node(dir, ['orders.js'], env);
      return JSON.parse(output) as { old: string; fresh: string };
    },
    remove: app.remove,
  };
}
