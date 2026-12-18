import { nextHappyStatus } from '../../src/domain/transfers';
import type { TransferStatus } from '../../src/domain/types';
import type { Db } from './db';
import { ApiError, openTransfers, transitionTransfer } from './repo';

/**
 * Sandbox processor. Until real pay-in and payout providers are connected, it
 * moves open transfers along the happy path after a delay per step. Real
 * provider callbacks will call transitionTransfer() the same way.
 */
export const DEFAULT_STEP_DELAYS: Partial<Record<TransferStatus, number>> = {
  awaiting_funds: 8_000,
  funds_received: 8_000,
  converting: 14_000,
};

const NOTES: Partial<Record<TransferStatus, string>> = {
  funds_received: 'Sandbox: payment confirmed',
  converting: 'Sandbox: FX executed at the locked rate',
  paid_out: 'Sandbox: payout confirmed by partner',
};

export async function runSimulatorTick(db: Db, delays = DEFAULT_STEP_DELAYS, now = Date.now()): Promise<number> {
  let moved = 0;
  for (const t of await openTransfers(db)) {
    const delay = delays[t.status];
    const next = nextHappyStatus(t.status);
    const since = Date.parse(t.updated_at instanceof Date ? t.updated_at.toISOString() : String(t.updated_at));
    if (delay === undefined || !next || now - since < delay) continue;
    try {
      await transitionTransfer(db, t.id, next, NOTES[next]);
      moved++;
    } catch (err) {
      // Lost a race with a cancel or another tick — the state machine rejected it, which is fine.
      if (!(err instanceof ApiError)) throw err;
    }
  }
  return moved;
}

export function startSimulator(db: Db, log: { error: (o: unknown, msg: string) => void }, intervalMs = 2000) {
  let running = false;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await runSimulatorTick(db);
    } catch (err) {
      log.error(err, 'simulator tick failed');
    } finally {
      running = false;
    }
  }, intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}
