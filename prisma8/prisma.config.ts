import { defineConfig, postgres18, postgresDriver, prisma7Schema } from '@prisma/orm-postgres/config';
import { definePrismaConfig } from 'prisma/config';

// First the Prisma 7 schema as it is, then, with CONTRACT=8, the same model in Prisma 8's own syntax.
export default definePrismaConfig({
  orm: defineConfig({
    contract:
      process.env.CONTRACT === '8'
        ? './prisma/contract.prisma'
        : prisma7Schema('prisma/schema.prisma', {
            requiredCapabilities: [...postgres18, ...postgresDriver],
          }),
    output: 'src/prisma',
    db: { connection: process.env.DATABASE_URL },
  }),
});
