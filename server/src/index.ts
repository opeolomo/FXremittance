import { resolve } from 'node:path';
import { buildApp } from './app';
import { migrate, pgliteDb, postgresDb, type Db } from './db';
import { RateService } from './rates';
import { purgeExpiredSessions } from './auth';
import { runKycSandboxTick } from './kyc';
import { startSimulator } from './simulator';

async function main() {
  const db: Db = process.env.DATABASE_URL
    ? postgresDb(process.env.DATABASE_URL)
    : await pgliteDb(process.env.PGLITE_DIR ?? resolve('.data/pglite'));

  const applied = await migrate(db);
  const app = await buildApp({
    db,
    rates: new RateService(),
    staticDir: process.env.STATIC_DIR ?? resolve('dist'),
    logger: true,
  });
  if (applied.length) app.log.info({ applied }, 'migrations applied');
  if (!process.env.DATABASE_URL) app.log.warn('DATABASE_URL not set — using embedded PGlite (local development only)');

  const stopSimulator = process.env.SIMULATE_PROCESSING === 'false' ? () => {} : startSimulator(db, app.log);

  // Sandbox KYC decisions (stand-in for provider webhooks) and session housekeeping.
  const timers = [
    ...(process.env.KYC_PROVIDER && process.env.KYC_PROVIDER !== 'sandbox'
      ? []
      : [setInterval(() => runKycSandboxTick(db).catch((err) => app.log.error(err, 'kyc sandbox tick failed')), 3000)]),
    setInterval(() => purgeExpiredSessions(db).catch((err) => app.log.error(err, 'session purge failed')), 3_600_000),
  ];
  timers.forEach((t) => t.unref());

  const shutdown = async () => {
    stopSimulator();
    timers.forEach(clearInterval);
    await app.close();
    await db.close();
    process.exit(0);
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  await app.listen({ host: '0.0.0.0', port: Number(process.env.PORT ?? 8080) });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
