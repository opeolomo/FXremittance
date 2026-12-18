import type { FieldDef, ValidatorId } from './types';

const stripSpaces = (v: string) => v.replace(/[\s-]/g, '');
const onlyDigits = (v: string) => v.replace(/\D/g, '');

/** ISO 13616 IBAN check (mod-97). */
export function isValidIban(value: string): boolean {
  const iban = stripSpaces(value).toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) return false;
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  const numeric = rearranged.replace(/[A-Z]/g, (ch) => String(ch.charCodeAt(0) - 55));
  let remainder = 0;
  for (const digit of numeric) remainder = (remainder * 10 + Number(digit)) % 97;
  return remainder === 1;
}

/** ABA routing number checksum (3-7-1 weighting). */
export function isValidAbaRouting(value: string): boolean {
  const d = onlyDigits(value);
  if (d.length !== 9 || value.replace(/\s/g, '').length !== 9) return false;
  const n = d.split('').map(Number);
  const sum = 3 * (n[0] + n[3] + n[6]) + 7 * (n[1] + n[4] + n[7]) + (n[2] + n[5] + n[8]);
  return sum % 10 === 0;
}

/** Mexican CLABE: 18 digits, weighted 3-7-1 mod 10 control digit. */
export function isValidClabe(value: string): boolean {
  const d = stripSpaces(value);
  if (!/^\d{18}$/.test(d)) return false;
  const weights = [3, 7, 1];
  const sum = d
    .slice(0, 17)
    .split('')
    .reduce((acc, ch, i) => acc + ((Number(ch) * weights[i % 3]) % 10), 0);
  return (10 - (sum % 10)) % 10 === Number(d[17]);
}

/** Luhn check, used for card numbers. */
export function isValidLuhn(value: string): boolean {
  const d = onlyDigits(value);
  if (d.length < 12 || d.length > 19) return false;
  let sum = 0;
  let double = false;
  for (let i = d.length - 1; i >= 0; i--) {
    let n = Number(d[i]);
    if (double) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    double = !double;
  }
  return sum % 10 === 0;
}

export function cardBrand(value: string): string {
  const d = onlyDigits(value);
  if (/^4/.test(d)) return 'Visa';
  if (/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(d)) return 'Mastercard';
  if (/^3[47]/.test(d)) return 'Amex';
  if (/^62/.test(d)) return 'UnionPay';
  if (/^(6011|65|64[4-9])/.test(d)) return 'Discover';
  if (/^(506[01]|507[89]|6500)/.test(d)) return 'Verve';
  return 'Card';
}

export function isValidExpiry(value: string, now = new Date()): boolean {
  const m = /^(\d{2})\s*\/\s*(\d{2})$/.exec(value.trim());
  if (!m) return false;
  const month = Number(m[1]);
  const year = 2000 + Number(m[2]);
  if (month < 1 || month > 12) return false;
  const endOfMonth = new Date(year, month, 1);
  return endOfMonth > now;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?\d{7,15}$/;

const RULES: Record<ValidatorId, (v: string, f: FieldDef) => string | null> = {
  required: (v) => (v.trim() ? null : 'Required'),
  iban: (v) => (isValidIban(v) ? null : 'Enter a valid IBAN'),
  bic: (v) => (/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/i.test(stripSpaces(v)) ? null : 'Enter an 8 or 11 character BIC'),
  ukSortCode: (v) => (/^\d{6}$/.test(stripSpaces(v)) ? null : 'Sort code is 6 digits'),
  ukAccount: (v) => (/^\d{8}$/.test(stripSpaces(v)) ? null : 'Account number is 8 digits'),
  abaRouting: (v) => (isValidAbaRouting(v) ? null : 'Enter a valid 9-digit routing number'),
  usAccount: (v) => (/^\d{4,17}$/.test(stripSpaces(v)) ? null : 'Account number is 4–17 digits'),
  caInstitution: (v) => (/^\d{3}$/.test(stripSpaces(v)) ? null : 'Institution number is 3 digits'),
  caTransit: (v) => (/^\d{5}$/.test(stripSpaces(v)) ? null : 'Transit number is 5 digits'),
  caAccount: (v) => (/^\d{7,12}$/.test(stripSpaces(v)) ? null : 'Account number is 7–12 digits'),
  clabe: (v) => (isValidClabe(v) ? null : 'Enter a valid 18-digit CLABE'),
  nuban: (v) => (/^\d{10}$/.test(stripSpaces(v)) ? null : 'NUBAN is 10 digits'),
  ifsc: (v) => (/^[A-Z]{4}0[A-Z0-9]{6}$/i.test(v.trim()) ? null : 'IFSC looks like HDFC0001234'),
  upi: (v) => (/^[\w.-]{2,256}@[a-zA-Z][a-zA-Z0-9]{2,64}$/.test(v.trim()) ? null : 'UPI ID looks like name@bank'),
  instapay: (v) => (/^[\w.-]{2,64}@instapay$/i.test(v.trim()) ? null : 'Address looks like name@instapay'),
  pixKey: (v) => (v.trim().length >= 5 ? null : 'Enter the recipient’s Pix key'),
  msisdn: (v) => (PHONE_RE.test(stripSpaces(v).replace(/[()]/g, '')) ? null : 'Enter a valid phone number'),
  email: (v) => (EMAIL_RE.test(v.trim()) ? null : 'Enter a valid email'),
  emailOrPhone: (v) =>
    EMAIL_RE.test(v.trim()) || PHONE_RE.test(stripSpaces(v).replace(/[()]/g, ''))
      ? null
      : 'Enter an email or phone number',
  digits: (v, f) => {
    const d = stripSpaces(v);
    const min = f.min ?? 1;
    const max = f.max ?? 34;
    if (!/^\d+$/.test(d)) return 'Digits only';
    if (d.length < min || d.length > max) return min === max ? `Must be ${min} digits` : `Must be ${min}–${max} digits`;
    return null;
  },
};

export function validateField(field: FieldDef, value: string | undefined): string | null {
  const v = value ?? '';
  if (!v.trim()) return field.optional ? null : 'Required';
  return field.validator ? RULES[field.validator](v, field) : null;
}

export function validateFields(fields: FieldDef[], values: Record<string, string>): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const f of fields) {
    const err = validateField(f, values[f.name]);
    if (err) errors[f.name] = err;
  }
  return errors;
}

/** Masks all but the last 4 characters for display. */
export function maskTail(value: string, keep = 4): string {
  const v = stripSpaces(value);
  if (v.length <= keep) return v;
  return '•••• ' + v.slice(-keep);
}

const NON_IDENTIFIER_FIELDS = new Set(['provider', 'bankName', 'accountType', 'pixKeyType', 'bic']);

/** Picks the most identifying detail (account number, phone, alias) for masked display. */
export function primaryIdentifier(details: Record<string, string>): string {
  const vals = Object.entries(details).filter(([k, v]) => v && !NON_IDENTIFIER_FIELDS.has(k));
  return vals.length ? vals[vals.length - 1][1] : '';
}
