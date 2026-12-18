import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { getCountry } from '../data/countries';
import { buildQuote, type QuoteResult } from '../domain/pricing';
import type { CardSummary, FundingMethod, Recipient } from '../domain/types';
import { useAuth } from './AuthContext';
import { useRates } from './RatesContext';

export interface Draft {
  sendCurrency: string;
  receiveCountry: string;
  amount: string;
  fixedSide: 'send' | 'receive';
  payoutMethodId: string;
  funding: FundingMethod;
  recipient?: Recipient;
  /** Save a new recipient for next time when the transfer is created. */
  saveRecipient: boolean;
  card?: CardSummary;
  bankName?: string;
  purpose: string;
}

const initial: Draft = {
  sendCurrency: 'GBP',
  receiveCountry: 'NG',
  amount: '500',
  fixedSide: 'send',
  payoutMethodId: getCountry('NG').payoutMethods[0].id,
  funding: 'bank',
  saveRecipient: true,
  purpose: '',
};

interface DraftState {
  draft: Draft;
  update: (patch: Partial<Draft>) => void;
  reset: () => void;
  quote: QuoteResult;
}

const Ctx = createContext<DraftState | null>(null);

export function DraftProvider({ children }: { children: ReactNode }) {
  const { rates } = useRates();
  const [draft, setDraft] = useState<Draft>(initial);
  const { me } = useAuth();

  // A different account (or logging out) must not inherit someone else's recipient or card.
  const userId = me?.user.id ?? null;
  const lastUser = useRef(userId);
  useEffect(() => {
    if (lastUser.current !== null && lastUser.current !== userId) {
      setDraft((d) => ({ ...d, recipient: undefined, card: undefined, bankName: undefined, purpose: '' }));
    }
    lastUser.current = userId;
  }, [userId]);

  const update = (patch: Partial<Draft>) =>
    setDraft((d) => {
      const next = { ...d, ...patch };
      // Keep the payout method valid when the destination changes.
      if (patch.receiveCountry && patch.receiveCountry !== d.receiveCountry) {
        const methods = getCountry(patch.receiveCountry).payoutMethods;
        if (!methods.some((m) => m.id === next.payoutMethodId)) next.payoutMethodId = methods[0].id;
        if (next.recipient?.country !== patch.receiveCountry) next.recipient = undefined;
      }
      return next;
    });

  const quote = useMemo(() => {
    const country = getCountry(draft.receiveCountry);
    const method = country.payoutMethods.find((m) => m.id === draft.payoutMethodId) ?? country.payoutMethods[0];
    return buildQuote({
      rates,
      sendCurrency: draft.sendCurrency,
      receiveCurrency: country.currency,
      amount: Number(draft.amount.replace(/,/g, '')),
      fixedSide: draft.fixedSide,
      funding: draft.funding,
      payoutKind: method.kind,
    });
  }, [rates, draft]);

  return (
    <Ctx.Provider value={{ draft, update, reset: () => setDraft(initial), quote }}>{children}</Ctx.Provider>
  );
}

export function useDraft() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useDraft must be used inside DraftProvider');
  return ctx;
}
