import { COUNTRIES } from '../data/countries';
import { CURRENCY_BY_CODE } from '../data/currencies';
import type { IdDocumentType, KycSubmission } from './types';

/** Countries whose residents can sign up and send (their currency is a funding currency). */
export const RESIDENCE_COUNTRIES = COUNTRIES.filter((c) => CURRENCY_BY_CODE[c.currency].canSend).map((c) => c.code);

/** ISO 3166-1 alpha-2 codes, for nationality and document issuer. */
export const ALL_COUNTRY_CODES = (
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ ' +
  'CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR ' +
  'GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP ' +
  'KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT ' +
  'MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW ' +
  'SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG ' +
  'UM US UY UZ VA VC VE VG VI VN WF WS YE YT ZA ZM ZW'
).split(' ');

export const DOCUMENT_TYPES: { value: IdDocumentType; label: string }[] = [
  { value: 'passport', label: 'Passport' },
  { value: 'national_id', label: 'National ID card' },
  { value: 'driving_licence', label: 'Driving licence' },
];

export const OCCUPATIONS = [
  'Employed', 'Self-employed', 'Business owner', 'Student', 'Retired', 'Homemaker', 'Unemployed', 'Other',
];

export const SOURCES_OF_FUNDS = [
  'Salary', 'Business income', 'Savings', 'Pension', 'Investments', 'Gift or inheritance', 'Sale of property', 'Other',
];

export const MIN_AGE = 18;

const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));

function ageOn(dob: string, now: Date): number {
  const d = new Date(`${dob}T00:00:00Z`);
  let age = now.getUTCFullYear() - d.getUTCFullYear();
  const m = now.getUTCMonth() - d.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < d.getUTCDate())) age--;
  return age;
}

const NAME_RE = /^[\p{L}][\p{L}\p{M}' .-]{0,59}$/u;

/** Field-level validation shared by the form and the API. Returns {field: message}. */
export function validateKyc(s: Partial<KycSubmission>, now = new Date()): Record<string, string> {
  const e: Record<string, string> = {};
  const req = (k: keyof KycSubmission, msg = 'Required') => {
    if (!String(s[k] ?? '').trim()) e[k] = msg;
  };
  (['firstName', 'lastName', 'dateOfBirth', 'nationality', 'countryOfResidence', 'addressLine1', 'city', 'postalCode',
    'phone', 'occupation', 'sourceOfFunds', 'documentType', 'documentNumber', 'documentCountry', 'documentExpiry'] as const)
    .forEach((k) => req(k));

  if (s.firstName && !NAME_RE.test(s.firstName.trim())) e.firstName = 'Use letters only, as on your ID';
  if (s.lastName && !NAME_RE.test(s.lastName.trim())) e.lastName = 'Use letters only, as on your ID';

  if (s.dateOfBirth) {
    if (!isDate(s.dateOfBirth)) e.dateOfBirth = 'Use the format YYYY-MM-DD';
    else if (ageOn(s.dateOfBirth, now) < MIN_AGE) e.dateOfBirth = `You must be at least ${MIN_AGE} to use FXRemit`;
    else if (ageOn(s.dateOfBirth, now) > 120) e.dateOfBirth = 'Check your date of birth';
  }
  if (s.nationality && !ALL_COUNTRY_CODES.includes(s.nationality)) e.nationality = 'Choose a country';
  if (s.documentCountry && !ALL_COUNTRY_CODES.includes(s.documentCountry)) e.documentCountry = 'Choose a country';
  if (s.countryOfResidence && !RESIDENCE_COUNTRIES.includes(s.countryOfResidence))
    e.countryOfResidence = 'We can’t serve residents of this country yet';

  for (const k of ['addressLine1', 'addressLine2', 'city'] as const)
    if (s[k] && s[k]!.length > 100) e[k] = 'Too long';
  if (s.postalCode && !/^[A-Za-z0-9 -]{2,12}$/.test(s.postalCode.trim())) e.postalCode = 'Check your postcode';
  if (s.phone && !/^\+\d{7,15}$/.test(s.phone.replace(/[\s()-]/g, ''))) e.phone = 'Use international format, e.g. +44 7700 900123';
  if (s.occupation && !OCCUPATIONS.includes(s.occupation)) e.occupation = 'Choose from the list';
  if (s.sourceOfFunds && !SOURCES_OF_FUNDS.includes(s.sourceOfFunds)) e.sourceOfFunds = 'Choose from the list';
  if (s.documentType && !DOCUMENT_TYPES.some((d) => d.value === s.documentType)) e.documentType = 'Choose a document type';
  if (s.documentNumber && !/^[A-Za-z0-9-]{5,20}$/.test(s.documentNumber.replace(/\s/g, '')))
    e.documentNumber = 'Enter the number exactly as printed (5–20 letters or digits)';
  if (s.documentExpiry) {
    if (!isDate(s.documentExpiry)) e.documentExpiry = 'Use the format YYYY-MM-DD';
    else if (Date.parse(`${s.documentExpiry}T23:59:59Z`) < now.getTime()) e.documentExpiry = 'This document has expired';
  }
  return e;
}
