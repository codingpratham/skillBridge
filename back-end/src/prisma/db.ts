import 'dotenv/config';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from './contract.js';
import contractJson from './contract.json' with { type: 'json' };

export const contract = contractFromJson<Contract>(contractJson);

// node-postgres currently treats sslmode=require as verify-full, which times out
// against Neon. uselibpqcompat restores encrypted connections without that check.
// channel_binding=require is also unsupported by the pg driver and drops the socket.
function databaseUrl(raw: string) {
  const url = new URL(raw);
  url.searchParams.delete('channel_binding');
  if (url.searchParams.get('sslmode') === 'require' && !url.searchParams.has('uselibpqcompat')) {
    url.searchParams.set('uselibpqcompat', 'true');
  }
  return url.toString();
}

const connectionString = process.env['DATABASE_URL'];
if (!connectionString) {
  throw new Error('DATABASE_URL is not configured');
}

export const db = postgres({
  contract,
  url: databaseUrl(connectionString),
});
