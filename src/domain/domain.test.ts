import { describe, expect, it } from 'vitest';
import { COUNTRIES } from '../data/countries';
import { CURRENCIES } from '../data/currencies';
import { FALLBACK_RATES } from '../services/rateProviders';
import { buildQuote, midRate, PRICING } from './pricing';
import { isValidAbaRouting, isValidClabe, isValidExpiry, isValidIban, isValidLuhn, validateField } from './validators';

const rates = FALLBACK_RATES;

describe('reference data', () => {
  it('has a fallback rate for every supported currency', () => {
    for (const c of CURRENCIES) expect(rates.rates[c.code], c.code).toBeGreaterThan(0);
  });
  it('every country uses a known currency and has payout methods', () => {
    const codes = new Set(CURRENCIES.map((c) => c.code));
    for (const c of COUNTRIES) {
      expect(codes.has(c.currency), c.code).toBe(true);
      expect(c.payoutMethods.length, c.code).toBeGreaterThan(0);
    }
  });
  it('covers all four regions', () => {
    expect(new Set(COUNTRIES.map((c) => c.region))).toEqual(new Set(['Europe', 'Americas', 'Africa', 'Asia']));
  });
});

describe('buildQuote', () => {
  const base = { rates, sendCurrency: 'GBP', receiveCurrency: 'NGN', funding: 'bank' as const, payoutKind: 'bank' as const };

  it('send-side quote deducts fees then converts at the customer rate', () => {
    const r = buildQuote({ ...base, amount: 500, fixedSide: 'send' });
    expect(r.ok).toBe(true);
    const q = r.quote!;
    expect(q.sendAmount).toBe(500);
    expect(q.customerRate).toBeCloseTo(midRate(rates, 'GBP', 'NGN') * (1 - PRICING.marginPct.emerging), 8);
    expect(q.convertedAmount).toBeCloseTo(500 - q.fee, 2);
    expect(q.receiveAmount).toBeCloseTo(q.convertedAmount * q.customerRate, 0);
  });

  it('receive-side quote grosses up so the recipient gets the exact amount', () => {
    const r = buildQuote({ ...base, amount: 250_000, fixedSide: 'receive', funding: 'card' });
    expect(r.ok).toBe(true);
    const q = r.quote!;
    expect(q.receiveAmount).toBe(250_000);
    expect(q.convertedAmount * q.customerRate).toBeGreaterThanOrEqual(250_000 - 1);
    expect(q.fee).toBeGreaterThan(PRICING.funding.card.fixedUsd * 0.5);
  });

  it('card costs more than bank', () => {
    const bank = buildQuote({ ...base, amount: 1000, fixedSide: 'send' }).quote!;
    const card = buildQuote({ ...base, amount: 1000, fixedSide: 'send', funding: 'card' }).quote!;
    expect(card.fee).toBeGreaterThan(bank.fee);
    expect(card.receiveAmount).toBeLessThan(bank.receiveAmount);
  });

  it('uses zero decimals for JPY / XOF', () => {
    const q = buildQuote({ ...base, receiveCurrency: 'JPY', amount: 123.45, fixedSide: 'send' }).quote!;
    expect(Number.isInteger(q.receiveAmount)).toBe(true);
  });

  it('enforces limits', () => {
    expect(buildQuote({ ...base, amount: 1, fixedSide: 'send' }).ok).toBe(false);
    expect(buildQuote({ ...base, amount: 50_000, fixedSide: 'send' }).ok).toBe(false);
    expect(buildQuote({ ...base, amount: 0, fixedSide: 'send' }).ok).toBe(false);
  });

  it('applies a tighter margin between major currencies', () => {
    const q = buildQuote({ ...base, receiveCurrency: 'EUR', amount: 100, fixedSide: 'send' }).quote!;
    expect(q.marginPct).toBe(PRICING.marginPct.major);
  });
});

describe('validators', () => {
  it('IBAN', () => {
    expect(isValidIban('DE89 3704 0044 0532 0130 00')).toBe(true);
    expect(isValidIban('GB82WEST12345698765432')).toBe(true);
    expect(isValidIban('DE89 3704 0044 0532 0130 01')).toBe(false);
  });
  it('ABA routing', () => {
    expect(isValidAbaRouting('021000021')).toBe(true);
    expect(isValidAbaRouting('021000022')).toBe(false);
  });
  it('CLABE', () => {
    expect(isValidClabe('002010077777777771')).toBe(true);
    expect(isValidClabe('002010077777777772')).toBe(false);
  });
  it('Luhn and expiry', () => {
    expect(isValidLuhn('4242 4242 4242 4242')).toBe(true);
    expect(isValidLuhn('4242 4242 4242 4241')).toBe(false);
    expect(isValidExpiry('12/99', new Date('2026-12-18'))).toBe(true);
    expect(isValidExpiry('11/26', new Date('2026-12-18'))).toBe(false);
  });
  it('field rules', () => {
    expect(validateField({ name: 'v', label: 'UPI', validator: 'upi' }, 'asha@okhdfc')).toBeNull();
    expect(validateField({ name: 'n', label: 'NUBAN', validator: 'nuban' }, '012345678')).not.toBeNull();
    expect(validateField({ name: 'p', label: 'Phone', validator: 'msisdn' }, '+254 712 345 678')).toBeNull();
    expect(validateField({ name: 'b', label: 'BIC', validator: 'bic', optional: true }, '')).toBeNull();
  });
  it('sample IBAN placeholders in country config are valid', () => {
    for (const c of COUNTRIES)
      for (const m of c.payoutMethods)
        for (const f of m.fields)
          if (f.validator === 'iban') expect(isValidIban(f.placeholder!), `${c.code} ${f.placeholder}`).toBe(true);
  });
});
