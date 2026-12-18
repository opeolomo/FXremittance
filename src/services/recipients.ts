import type { Recipient } from '../domain/types';
import { API_ENABLED, apiDelete, apiGet, apiPost } from './api';
import { readJson, writeJson } from './storage';

export interface RecipientStore {
  list(): Promise<Recipient[]>;
  save(r: Omit<Recipient, 'id' | 'createdAt'> & { id?: string }): Promise<Recipient>;
  remove(id: string): Promise<void>;
}

const KEY = 'fxr.recipients.v1';
const newId = () => `rcp_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

const localStore: RecipientStore = {
  async list() {
    return readJson<Recipient[]>(KEY, []);
  },
  async save(r) {
    const all = readJson<Recipient[]>(KEY, []);
    const saved: Recipient = { ...r, id: r.id?.startsWith('rcp_') ? r.id : newId(), createdAt: new Date().toISOString() };
    writeJson(KEY, [saved, ...all.filter((x) => x.id !== saved.id)]);
    return saved;
  },
  async remove(id) {
    writeJson(KEY, readJson<Recipient[]>(KEY, []).filter((r) => r.id !== id));
  },
};

const apiStore: RecipientStore = {
  list: async () => (await apiGet<{ data: Recipient[] }>('/v1/recipients')).data,
  save: ({ fullName, country, methodId, details }) => apiPost<Recipient>('/v1/recipients', { fullName, country, methodId, details }),
  remove: (id) => apiDelete(`/v1/recipients/${encodeURIComponent(id)}`),
};

export const recipientStore: RecipientStore = API_ENABLED ? apiStore : localStore;
