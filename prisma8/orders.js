// Reads every order, then writes one. Prints what Prisma 8 says each holds.
import 'temporal-polyfill/global';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import contractJson from './src/prisma/contract.json' with { type: 'json' };

const db = postgres({ contract: contractFromJson(contractJson), url: process.env.DATABASE_URL });
const placedAt = new Date(process.env.PLACED_AT);
const old = await db.orm.public.Order.where({ label: 'old' }).first();
const fresh = await db.orm.public.Order.create({ label: 'new', placedAt });
console.log(JSON.stringify({ old: old.placedAt, fresh: fresh.placedAt }));
process.exit(0);
