// Generates the two Prisma 7 clients and installs Prisma 8, which can't share a node_modules with 7.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const root = `${import.meta.dirname}/..`;
const generate = (schema: string) =>
  run('node', ['node_modules/prisma/build/index.js', 'generate'], {
    cwd: root,
    env: { ...process.env, SCHEMA: schema, CHECKPOINT_DISABLE: '1' },
  });
await Promise.all([
  generate('before/schema.prisma'),
  generate('prisma/schema.prisma'),
  run('npm', ['ci', '--no-audit', '--no-fund'], { cwd: `${root}/prisma8` }),
]);
