import type { Recipient } from '../domain/types';
import { readJson, uid, writeJson } from './storage';

const KEY = 'fxr.recipients.v1';

export function listRecipients(): Recipient[] {
  return readJson<Recipient[]>(KEY, []);
}

export function saveRecipient(r: Omit<Recipient, 'id' | 'createdAt'> & { id?: string }): Recipient {
  const all = listRecipients();
  const saved: Recipient = { ...r, id: r.id ?? uid('rcp'), createdAt: new Date().toISOString() };
  writeJson(KEY, [saved, ...all.filter((x) => x.id !== saved.id)]);
  return saved;
}

export function deleteRecipient(id: string): void {
  writeJson(KEY, listRecipients().filter((r) => r.id !== id));
}
