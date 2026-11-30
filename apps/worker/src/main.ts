import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { readRuntimeConfig } from '@nextsignal/adapters/local-config';
import { openLocalRuntime } from '@nextsignal/adapters/local-postgres';
import { AbsProvider, PostgresAbsCache } from '@nextsignal/adapters/abs-provider';
import { access } from 'node:fs/promises';
import { createFixtureServer } from './server.js';
import { bindAuthRuntime, openAuthRuntime, readLocalAuth } from '@nextsignal/adapters/auth-local';
import { PostgresDatabase } from '@nextsignal/adapters/postgres';
import { Pool } from 'pg';
import { z } from 'zod';

const staging = process.env.NEXTSIGNAL_AUTH_MODE === 'supabase-staging';
const realAuth = staging || process.env.NEXTSIGNAL_AUTH_MODE === 'supabase-local';
if ((process.env.NEXTSIGNAL_LOCAL_FIXTURE !== '1' && !realAuth) || process.env.NODE_ENV === 'production') throw new Error('Explicit development runtime required.');
const root = resolve(process.env.NEXTSIGNAL_ROOT ?? process.cwd());
await mkdir(resolve(root, '.local'), { recursive: true });
try { await access(resolve(root,'.local/migration.lock')); throw new Error('Data migration is running; worker must remain stopped.'); }
catch(error) { if(!(typeof error==='object'&&error&&'code' in error&&error.code==='ENOENT'))throw error; }
const testPort = process.env.NEXTSIGNAL_E2E_PG_PORT;
const local = staging ? await openStagingRuntime() : realAuth ? openAuthRuntime(await readLocalAuth(root)) : openLocalRuntime(await readRuntimeConfig(root, testPort ? Number(testPort) : undefined));
async function openStagingRuntime() {
  const config = z.object({ host: z.string().regex(/^aws-\d+-ap-southeast-2\.pooler\.supabase\.com$/), ref: z.string().regex(/^[a-z0-9]{20}$/), backendPassword: z.string().min(32), queuePassword: z.string().min(32), caFile: z.string().min(1) })
    .strict().safeParse(JSON.parse(await readFile(resolve(root, '.local/staging-db.json'), 'utf8')));
  if (!config.success) throw new Error('Invalid staging runtime configuration.');
  const { host, ref, backendPassword, queuePassword, caFile } = config.data;
  const url = `https://${ref}.supabase.co`;
  const key = process.env.NEXTSIGNAL_STAGING_AUTH_KEY;
  if (process.env.NEXTSIGNAL_STAGING_AUTH_URL !== url || !key?.startsWith('sb_publishable_')) throw new Error('Staging database and Auth project do not match.');
  const common = { host, port: 5432, database: 'postgres', max: 2, connectionTimeoutMillis: 6000, ssl: { ca: await readFile(resolve(root,caFile), 'utf8'), rejectUnauthorized: true } };
  const backend = new Pool({ ...common, user: `nextsignal_staging_backend.${ref}`, password: backendPassword });
  const queue = new Pool({ ...common, user: `nextsignal_staging_queue.${ref}`, password: queuePassword });
  for (const pool of [backend, queue]) pool.on('error', () => console.error('Staging database connection closed unexpectedly.'));
  return bindAuthRuntime({ url, key }, new PostgresDatabase(backend, queue));
}
const ready=await local.db.asUser('00000000-0000-4000-8000-000000000001',tx=>tx.query('select id from public.workspaces limit 1'));
if(!ready.rows.length && !realAuth){await local.close();throw new Error('Native local database is not initialized/migrated. Run db:migrate or npm run dev:fixture first.');}
const key = randomBytes(32).toString('hex');
const abs = !staging && process.env.NEXTSIGNAL_ABS_ENABLED === '1'
  ? new AbsProvider(new PostgresAbsCache(work => local.db.asWorker(work))) : undefined;
const { server, runner } = createFixtureServer(local.db, local.sessions, key, abs, staging);
server.listen(staging ? 4312 : testPort ? 0 : 4311, '127.0.0.1', async () => {
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected a loopback TCP worker address.');
  const url = `http://127.0.0.1:${address.port}`;
  await writeFile(resolve(root, staging ? '.local/runtime-staging.json' : '.local/runtime.json'), JSON.stringify({ url, key }), { mode: 0o600 });
  console.log(`Worker ready at ${url} using ${staging ? 'Sydney staging' : 'Docker PostgreSQL'}. ABS ${abs ? 'enabled' : 'disabled'}.`);
});
let active = false;
const timer = setInterval(() => {
  if (active) return;
  active = true;
  void runner.processOne().catch(() => console.error('Fixture worker iteration failed; inspect database run status.')).finally(() => { active = false; });
}, 250);
/** 停止领取新任务，等待当前任务结束后关闭数据库连接。 */
async function shutdown() { clearInterval(timer); server.close(); while (active) await new Promise(r => setTimeout(r, 25)); await local.close(); process.exit(0); }
process.on('SIGINT', () => { void shutdown(); });
process.on('SIGTERM', () => { void shutdown(); });
