import type { Currency } from '../domain/types';

const c = (
  code: string,
  name: string,
  symbol: string,
  opts: Partial<Pick<Currency, 'decimals' | 'canSend' | 'tier'>> = {},
): Currency => ({
  code,
  name,
  symbol,
  decimals: opts.decimals ?? 2,
  canSend: opts.canSend ?? false,
  tier: opts.tier ?? 'major',
});

export const CURRENCIES: Currency[] = [
  // Europe
  c('EUR', 'Euro', '€', { canSend: true }),
  c('GBP', 'British Pound', '£', { canSend: true }),
  c('CHF', 'Swiss Franc', 'CHF', { canSend: true }),
  c('SEK', 'Swedish Krona', 'kr', { canSend: true }),
  c('NOK', 'Norwegian Krone', 'kr', { canSend: true }),
  c('DKK', 'Danish Krone', 'kr', { canSend: true }),
  c('PLN', 'Polish Złoty', 'zł', { canSend: true }),
  // Americas
  c('USD', 'US Dollar', '$', { canSend: true }),
  c('CAD', 'Canadian Dollar', 'C$', { canSend: true }),
  c('MXN', 'Mexican Peso', 'MX$', { tier: 'emerging' }),
  c('BRL', 'Brazilian Real', 'R$', { tier: 'emerging' }),
  // Africa
  c('NGN', 'Nigerian Naira', '₦', { tier: 'emerging' }),
  c('GHS', 'Ghanaian Cedi', 'GH₵', { tier: 'emerging' }),
  c('KES', 'Kenyan Shilling', 'KSh', { tier: 'emerging' }),
  c('ZAR', 'South African Rand', 'R', { canSend: true, tier: 'emerging' }),
  c('EGP', 'Egyptian Pound', 'E£', { tier: 'emerging' }),
  c('MAD', 'Moroccan Dirham', 'MAD', { tier: 'emerging' }),
  c('XOF', 'West African CFA Franc', 'CFA', { decimals: 0, tier: 'emerging' }),
  // Asia
  c('CNY', 'Chinese Yuan', '¥', { tier: 'emerging' }),
  c('JPY', 'Japanese Yen', '¥', { decimals: 0, canSend: true }),
  c('INR', 'Indian Rupee', '₹', { tier: 'emerging' }),
  c('PKR', 'Pakistani Rupee', 'Rs', { tier: 'emerging' }),
  c('PHP', 'Philippine Peso', '₱', { tier: 'emerging' }),
  c('SGD', 'Singapore Dollar', 'S$', { canSend: true }),
  c('HKD', 'Hong Kong Dollar', 'HK$', { canSend: true }),
  c('AED', 'UAE Dirham', 'AED', { canSend: true }),
];

export const CURRENCY_BY_CODE: Record<string, Currency> = Object.fromEntries(
  CURRENCIES.map((cur) => [cur.code, cur]),
);

export const SEND_CURRENCIES = CURRENCIES.filter((cur) => cur.canSend);

export function getCurrency(code: string): Currency {
  const cur = CURRENCY_BY_CODE[code];
  if (!cur) throw new Error(`Unsupported currency ${code}`);
  return cur;
}

/** Map currency -> ISO country code used for its flag. */
export const CURRENCY_FLAG_COUNTRY: Record<string, string> = {
  EUR: 'EU', GBP: 'GB', CHF: 'CH', SEK: 'SE', NOK: 'NO', DKK: 'DK', PLN: 'PL',
  USD: 'US', CAD: 'CA', MXN: 'MX', BRL: 'BR',
  NGN: 'NG', GHS: 'GH', KES: 'KE', ZAR: 'ZA', EGP: 'EG', MAD: 'MA', XOF: 'SN',
  CNY: 'CN', JPY: 'JP', INR: 'IN', PKR: 'PK', PHP: 'PH', SGD: 'SG', HKD: 'HK', AED: 'AE',
};
