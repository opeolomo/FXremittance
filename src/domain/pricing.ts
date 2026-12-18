import { getCurrency } from '../data/currencies';
import type { FundingMethod, PayoutKind, Quote, RatesSnapshot } from './types';

/**
 * MVP pricing configuration. All fixed amounts are in USD and converted to the
 * send currency at the mid-market rate. Replace with a pricing service later.
 */
export const PRICING = {
  /** FX margin applied over the mid-market rate, by the higher of the two currency tiers. */
  marginPct: { major: 0.004, emerging: 0.009 },
  funding: {
    bank: { fixedUsd: 0.99, pct: 0 },
    card: { fixedUsd: 0.99, pct: 0.015 },
  } satisfies Record<FundingMethod, { fixedUsd: number; pct: number }>,
  payout: {
    bank: { fixedUsd: 0 },
    wallet: { fixedUsd: 0.5 },
    alias: { fixedUsd: 0 },
  } satisfies Record<PayoutKind, { fixedUsd: number }>,
  limitsUsd: { min: 5, max: 10_000 },
  quoteTtlMinutes: 10,
};

export function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * f) / f;
}

/** Mid-market rate: how many `to` units one `from` unit buys. */
export function midRate(rates: RatesSnapshot, from: string, to: string): number {
  const f = rates.rates[from];
  const t = rates.rates[to];
  if (!f || !t) throw new Error(`No rate for ${from}/${to}`);
  return t / f;
}

export function marginFor(from: string, to: string): number {
  if (from === to) return 0;
  const emerging = getCurrency(from).tier === 'emerging' || getCurrency(to).tier === 'emerging';
  return emerging ? PRICING.marginPct.emerging : PRICING.marginPct.major;
}

export interface QuoteInput {
  rates: RatesSnapshot;
  sendCurrency: string;
  receiveCurrency: string;
  amount: number;
  /** Whether `amount` is what the sender pays or what the recipient gets. */
  fixedSide: 'send' | 'receive';
  funding: FundingMethod;
  payoutKind: PayoutKind;
  now?: Date;
}

export type QuoteResult = { ok: true; quote: Quote } | { ok: false; error: string; quote?: Quote };

export function buildQuote(input: QuoteInput): QuoteResult {
  const { rates, sendCurrency, receiveCurrency, amount, fixedSide, funding, payoutKind } = input;
  const now = input.now ?? new Date();
  const sendCur = getCurrency(sendCurrency);
  const recvCur = getCurrency(receiveCurrency);

  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, error: 'Enter an amount' };

  const mid = midRate(rates, sendCurrency, receiveCurrency);
  const margin = marginFor(sendCurrency, receiveCurrency);
  const customerRate = mid * (1 - margin);
  const usdPerSend = 1 / rates.rates[sendCurrency];

  const fund = PRICING.funding[funding];
  const fundingFixed = fund.fixedUsd / usdPerSend;
  const payoutFixed = PRICING.payout[payoutKind].fixedUsd / usdPerSend;
  const fixed = fundingFixed + payoutFixed;

  const feesFor = (send: number) => {
    const breakdown = [
      {
        label: funding === 'card' ? 'Card processing' : 'Bank transfer fee',
        amount: roundTo(fundingFixed + send * fund.pct, sendCur.decimals),
      },
    ];
    if (payoutFixed > 0) breakdown.push({ label: 'Wallet payout fee', amount: roundTo(payoutFixed, sendCur.decimals) });
    return { breakdown, total: roundTo(breakdown.reduce((a, b) => a + b.amount, 0), sendCur.decimals) };
  };

  let sendAmount: number;
  let receiveAmount: number;

  if (fixedSide === 'send') {
    sendAmount = roundTo(amount, sendCur.decimals);
    const converted = sendAmount - feesFor(sendAmount).total;
    receiveAmount = roundTo(Math.max(converted, 0) * customerRate, recvCur.decimals);
  } else {
    receiveAmount = roundTo(amount, recvCur.decimals);
    const needed = receiveAmount / customerRate;
    // Gross up so the percentage fee is charged on the total debit; round up so the recipient is never short.
    const step = 10 ** -sendCur.decimals;
    sendAmount = Math.ceil(((needed + fixed) / (1 - fund.pct)) / step - 1e-9) * step;
    sendAmount = roundTo(sendAmount, sendCur.decimals);
  }

  const { breakdown: feeBreakdown, total: fee } = feesFor(sendAmount);
  const convertedAmount = roundTo(sendAmount - fee, sendCur.decimals);

  const quote: Quote = {
    sendCurrency,
    receiveCurrency,
    sendAmount,
    receiveAmount,
    convertedAmount,
    fee,
    feeBreakdown,
    midRate: mid,
    customerRate,
    marginPct: margin,
    rateSource: rates.source,
    rateAsOf: rates.asOf,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + PRICING.quoteTtlMinutes * 60_000).toISOString(),
  };

  const sendUsd = sendAmount * usdPerSend;
  if (convertedAmount <= 0 || receiveAmount <= 0) return { ok: false, error: 'Amount is too small to cover fees', quote };
  if (sendUsd < PRICING.limitsUsd.min) {
    return { ok: false, error: `Minimum is ${formatMoney(PRICING.limitsUsd.min / usdPerSend, sendCurrency)}`, quote };
  }
  if (sendUsd > PRICING.limitsUsd.max) {
    return { ok: false, error: `Maximum per transfer is ${formatMoney(PRICING.limitsUsd.max / usdPerSend, sendCurrency)}`, quote };
  }
  return { ok: true, quote };
}

export function formatMoney(value: number, currency: string, opts: { withCode?: boolean } = {}): string {
  const cur = getCurrency(currency);
  const n = new Intl.NumberFormat(undefined, {
    minimumFractionDigits: cur.decimals,
    maximumFractionDigits: cur.decimals,
  }).format(value);
  return opts.withCode === false ? n : `${n} ${currency}`;
}

/** Formats an FX rate with enough significant digits to be meaningful. */
export function formatRate(rate: number): string {
  const digits = rate >= 100 ? 2 : rate >= 1 ? 4 : 6;
  return new Intl.NumberFormat(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(rate);
}
