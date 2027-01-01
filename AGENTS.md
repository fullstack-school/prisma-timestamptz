# AGENTS.md

Instructions for coding agents working in this repo. It is the example code for the fullstack.school
article "Prisma 7 DateTime with timestamptz needs a UTC session timezone" (https://fullstack.school/prisma-datetime-timezone/).

- Node 24.7 or later runs the TypeScript in `src/` and `test/` directly: no build step. Imports use the
  `.ts` extension, and only type syntax Node can strip is allowed (`erasableSyntaxOnly`).
- `npm run check` runs the type check, Biome and the tests. Run it before you finish.
- The README is checked in CI against the fullstack.school README standard
  (https://github.com/fullstack-school/example-kit). Code blocks marked `<!-- include: file#region -->` are
  copied from the `#region` markers in the source: change the source, then run
  `npx --yes -p github:fullstack-school/example-kit check-readme --fix`.
- Runtime dependencies stay at Prisma and pg. Prisma 8 lives in `prisma8/` with its own lockfile.
