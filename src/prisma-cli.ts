import { execFile } from 'node:child_process';
import { cp, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MIGRATIONS } from './orders.ts';

const root = `${import.meta.dirname}/..`;

/** Runs a Node script to its end and returns the exit code and everything it printed. */
export function node(cwd: string, args: string[], env: Record<string, string> = {}) {
  return new Promise<{ exit: number; output: string }>((resolve) => {
    const child = execFile(
      process.execPath,
      args,
      { cwd, env: { ...process.env, NO_COLOR: '1', CHECKPOINT_DISABLE: '1', ...env } },
      (_, stdout, stderr) => resolve({ exit: child.exitCode ?? 1, output: stdout + stderr }),
    );
  });
}

export const prisma7 = (cwd: string, url: string, ...args: string[]) =>
  node(cwd, ['node_modules/prisma/build/index.js', ...args], { DATABASE_URL: url });

/** A throwaway Prisma project: this repo's packages, with the files the caller puts in it. */
export async function project(from?: string) {
  const dir = await mkdtemp(join(tmpdir(), 'tz-app-'));
  if (from) await cp(from, dir, { recursive: true });
  else {
    await mkdir(join(dir, 'prisma/migrations'), { recursive: true });
    await cp(`${root}/prisma.config.ts`, join(dir, 'prisma.config.ts'));
    await cp(`${root}/before/schema.prisma`, join(dir, 'prisma/schema.prisma'));
    for (const f of ['migration_lock.toml', '20260901090000_init'])
      await cp(`${MIGRATIONS}/${f}`, join(dir, 'prisma/migrations', f), { recursive: true });
  }
  await symlink(`${root}/node_modules`, join(dir, 'node_modules'));
  return {
    dir,
    async addMigration(name: string, sql: string) {
      await mkdir(join(dir, 'prisma/migrations', name));
      await writeFile(join(dir, 'prisma/migrations', name, 'migration.sql'), sql);
    },
    deploy: (url: string) => prisma7(dir, url, 'migrate', 'deploy'),
    remove: () => rm(dir, { recursive: true, force: true }),
  };
}
