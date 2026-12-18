import type { Country, FieldDef, PayoutMethod, Region } from '../domain/types';

/* ------------------------------------------------------------------ */
/* Field builders                                                      */
/* ------------------------------------------------------------------ */

const ibanField = (example: string): FieldDef => ({
  name: 'iban',
  label: 'IBAN',
  placeholder: example,
  validator: 'iban',
  hint: 'Found on the recipient’s bank statement or banking app.',
});

const bicField: FieldDef = {
  name: 'bic',
  label: 'SWIFT / BIC',
  placeholder: 'e.g. DEUTDEFF',
  validator: 'bic',
  optional: true,
};

const phoneField = (dialCode: string, label = 'Mobile number'): FieldDef => ({
  name: 'phone',
  label,
  type: 'tel',
  placeholder: `${dialCode} …`,
  validator: 'msisdn',
  hint: 'Include the country code.',
});

const providerField = (providers: string[], label = 'Provider'): FieldDef => ({
  name: 'provider',
  label,
  type: 'select',
  options: providers.map((p) => ({ value: p, label: p })),
  validator: 'required',
});

const bankSelect = (banks: string[]): FieldDef => ({
  name: 'bankName',
  label: 'Bank',
  type: 'select',
  options: banks.map((b) => ({ value: b, label: b })),
  validator: 'required',
});

const accountNumber = (min: number, max: number, placeholder?: string): FieldDef => ({
  name: 'accountNumber',
  label: 'Account number',
  placeholder: placeholder ?? '0'.repeat(min),
  validator: 'digits',
  min,
  max,
});

/* ------------------------------------------------------------------ */
/* Method builders                                                     */
/* ------------------------------------------------------------------ */

const ibanBank = (example: string, eta = 'Same day'): PayoutMethod => ({
  id: 'bank_iban',
  kind: 'bank',
  label: 'Bank account',
  description: 'Deposit to any bank account via IBAN',
  eta,
  fields: [ibanField(example), bicField],
});

const wallet = (providers: string[], dialCode: string, eta = 'Within minutes'): PayoutMethod => ({
  id: 'wallet',
  kind: 'wallet',
  label: 'Mobile wallet',
  description: providers.join(', '),
  eta,
  fields: [providerField(providers, 'Wallet provider'), phoneField(dialCode, 'Wallet phone number')],
});

const phoneAlias = (id: string, scheme: string, dialCode: string, eta = 'Within minutes'): PayoutMethod => ({
  id,
  kind: 'alias',
  label: scheme,
  description: `Pay to a ${scheme}-registered phone number`,
  eta,
  fields: [phoneField(dialCode, `${scheme} phone number`)],
});

/* ------------------------------------------------------------------ */
/* Countries                                                           */
/* ------------------------------------------------------------------ */

const country = (
  code: string,
  name: string,
  currency: string,
  region: Region,
  dialCode: string,
  payoutMethods: PayoutMethod[],
): Country => ({ code, name, currency, region, dialCode, payoutMethods });

export const COUNTRIES: Country[] = [
  /* ---------------- Europe ---------------- */
  country('GB', 'United Kingdom', 'GBP', 'Europe', '+44', [
    {
      id: 'bank_uk',
      kind: 'bank',
      label: 'Bank account',
      description: 'Sort code and account number (Faster Payments)',
      eta: 'Within minutes',
      fields: [
        { name: 'sortCode', label: 'Sort code', placeholder: '12-34-56', validator: 'ukSortCode' },
        { name: 'accountNumber', label: 'Account number', placeholder: '12345678', validator: 'ukAccount' },
      ],
    },
    { ...ibanBank('GB82 WEST 1234 5698 7654 32'), id: 'bank_iban', label: 'Bank account (IBAN)' },
  ]),
  country('DE', 'Germany', 'EUR', 'Europe', '+49', [ibanBank('DE89 3704 0044 0532 0130 00', 'Within minutes (SEPA Instant)')]),
  country('FR', 'France', 'EUR', 'Europe', '+33', [ibanBank('FR14 2004 1010 0505 0001 3M02 606', 'Within minutes (SEPA Instant)')]),
  country('ES', 'Spain', 'EUR', 'Europe', '+34', [
    ibanBank('ES91 2100 0418 4502 0005 1332', 'Within minutes (SEPA Instant)'),
    phoneAlias('alias_bizum', 'Bizum', '+34'),
  ]),
  country('IT', 'Italy', 'EUR', 'Europe', '+39', [ibanBank('IT60 X054 2811 1010 0000 0123 456', 'Within minutes (SEPA Instant)')]),
  country('NL', 'Netherlands', 'EUR', 'Europe', '+31', [ibanBank('NL91 ABNA 0417 1643 00', 'Within minutes (SEPA Instant)')]),
  country('CH', 'Switzerland', 'CHF', 'Europe', '+41', [
    ibanBank('CH93 0076 2011 6238 5295 7'),
    phoneAlias('alias_twint', 'TWINT', '+41'),
  ]),
  country('SE', 'Sweden', 'SEK', 'Europe', '+46', [
    ibanBank('SE45 5000 0000 0583 9825 7466'),
    phoneAlias('alias_swish', 'Swish', '+46'),
  ]),
  country('NO', 'Norway', 'NOK', 'Europe', '+47', [
    ibanBank('NO93 8601 1117 947'),
    phoneAlias('alias_vipps', 'Vipps', '+47'),
  ]),
  country('DK', 'Denmark', 'DKK', 'Europe', '+45', [
    ibanBank('DK50 0040 0440 1162 43'),
    phoneAlias('alias_mobilepay', 'MobilePay', '+45'),
  ]),
  country('PL', 'Poland', 'PLN', 'Europe', '+48', [
    ibanBank('PL61 1090 1014 0000 0712 1981 2874'),
    phoneAlias('alias_blik', 'BLIK', '+48'),
  ]),

  /* ---------------- Americas ---------------- */
  country('US', 'United States', 'USD', 'Americas', '+1', [
    {
      id: 'bank_ach',
      kind: 'bank',
      label: 'Bank account',
      description: 'ACH routing and account number',
      eta: '1 business day',
      fields: [
        { name: 'routingNumber', label: 'Routing number (ABA)', placeholder: '021000021', validator: 'abaRouting' },
        { name: 'accountNumber', label: 'Account number', placeholder: '000123456789', validator: 'usAccount' },
        {
          name: 'accountType',
          label: 'Account type',
          type: 'select',
          options: [
            { value: 'checking', label: 'Checking' },
            { value: 'savings', label: 'Savings' },
          ],
          validator: 'required',
        },
      ],
    },
    {
      id: 'alias_zelle',
      kind: 'alias',
      label: 'Zelle',
      description: 'Pay to a Zelle-enrolled email or phone',
      eta: 'Within minutes',
      fields: [{ name: 'handle', label: 'Email or US phone', placeholder: 'name@example.com', validator: 'emailOrPhone' }],
    },
  ]),
  country('CA', 'Canada', 'CAD', 'Americas', '+1', [
    {
      id: 'bank_eft',
      kind: 'bank',
      label: 'Bank account',
      description: 'Transit, institution and account number (EFT)',
      eta: '1 business day',
      fields: [
        { name: 'institution', label: 'Institution number', placeholder: '003', validator: 'caInstitution' },
        { name: 'transit', label: 'Transit number', placeholder: '12345', validator: 'caTransit' },
        { name: 'accountNumber', label: 'Account number', placeholder: '1234567', validator: 'caAccount' },
      ],
    },
    {
      id: 'alias_interac',
      kind: 'alias',
      label: 'Interac e-Transfer',
      description: 'Pay to an email or phone registered for Autodeposit',
      eta: 'Within minutes',
      fields: [{ name: 'handle', label: 'Email or phone', placeholder: 'name@example.com', validator: 'emailOrPhone' }],
    },
  ]),
  country('MX', 'Mexico', 'MXN', 'Americas', '+52', [
    {
      id: 'bank_clabe',
      kind: 'bank',
      label: 'Bank account (SPEI)',
      description: '18-digit CLABE',
      eta: 'Within minutes',
      fields: [{ name: 'clabe', label: 'CLABE', placeholder: '002010077777777771', validator: 'clabe' }],
    },
    phoneAlias('alias_dimo', 'DiMo', '+52'),
    wallet(['Mercado Pago'], '+52'),
  ]),
  country('BR', 'Brazil', 'BRL', 'Americas', '+55', [
    {
      id: 'alias_pix',
      kind: 'alias',
      label: 'Pix',
      description: 'Pay to any Pix key — CPF/CNPJ, email, phone or random key',
      eta: 'Within minutes',
      fields: [
        {
          name: 'pixKeyType',
          label: 'Pix key type',
          type: 'select',
          options: [
            { value: 'cpf', label: 'CPF / CNPJ' },
            { value: 'email', label: 'Email' },
            { value: 'phone', label: 'Phone' },
            { value: 'evp', label: 'Random key' },
          ],
          validator: 'required',
        },
        { name: 'pixKey', label: 'Pix key', placeholder: 'e.g. 123.456.789-09', validator: 'pixKey' },
      ],
    },
    {
      id: 'bank_br',
      kind: 'bank',
      label: 'Bank account',
      description: 'Bank code, branch and account number',
      eta: 'Same day',
      fields: [
        { name: 'bankCode', label: 'Bank code', placeholder: '001', validator: 'digits', min: 3, max: 3 },
        { name: 'branch', label: 'Branch (agência)', placeholder: '1234', validator: 'digits', min: 4, max: 5 },
        accountNumber(5, 12, '123456789'),
        { name: 'taxId', label: 'Recipient CPF / CNPJ', placeholder: '123.456.789-09', validator: 'digits', min: 11, max: 14 },
      ],
    },
  ]),

  /* ---------------- Africa ---------------- */
  country('NG', 'Nigeria', 'NGN', 'Africa', '+234', [
    {
      id: 'bank_nuban',
      kind: 'bank',
      label: 'Bank account',
      description: '10-digit NUBAN account (NIP instant transfer)',
      eta: 'Within minutes',
      fields: [
        bankSelect([
          'Access Bank', 'First Bank of Nigeria', 'Guaranty Trust Bank', 'United Bank for Africa',
          'Zenith Bank', 'Stanbic IBTC', 'Fidelity Bank', 'Ecobank Nigeria', 'Wema Bank', 'Kuda Microfinance Bank',
        ]),
        { name: 'accountNumber', label: 'Account number (NUBAN)', placeholder: '0123456789', validator: 'nuban' },
      ],
    },
    wallet(['OPay', 'PalmPay', 'Moniepoint', 'MTN MoMo PSB'], '+234'),
  ]),
  country('GH', 'Ghana', 'GHS', 'Africa', '+233', [
    wallet(['MTN Mobile Money', 'Telecel Cash', 'AT Money'], '+233'),
    {
      id: 'bank_gh',
      kind: 'bank',
      label: 'Bank account',
      description: 'GhIPSS instant pay',
      eta: 'Within minutes',
      fields: [
        bankSelect(['GCB Bank', 'Ecobank Ghana', 'Absa Ghana', 'Stanbic Bank Ghana', 'Fidelity Bank Ghana', 'CalBank']),
        accountNumber(10, 16, '1234567890123'),
      ],
    },
  ]),
  country('KE', 'Kenya', 'KES', 'Africa', '+254', [
    wallet(['M-Pesa', 'Airtel Money'], '+254'),
    {
      id: 'bank_ke',
      kind: 'bank',
      label: 'Bank account',
      description: 'PesaLink instant transfer',
      eta: 'Within minutes',
      fields: [
        bankSelect(['Equity Bank', 'KCB Bank', 'Co-operative Bank', 'NCBA Bank', 'Absa Kenya', 'Stanbic Kenya']),
        accountNumber(10, 16, '0123456789012'),
      ],
    },
  ]),
  country('ZA', 'South Africa', 'ZAR', 'Africa', '+27', [
    {
      id: 'bank_za',
      kind: 'bank',
      label: 'Bank account',
      description: 'EFT / RTC to any South African bank',
      eta: 'Same day',
      fields: [
        bankSelect(['Absa', 'Capitec', 'FNB', 'Nedbank', 'Standard Bank', 'TymeBank', 'Discovery Bank']),
        { name: 'branchCode', label: 'Branch code', placeholder: '250655', validator: 'digits', min: 6, max: 6 },
        accountNumber(9, 12, '62000000000'),
      ],
    },
    phoneAlias('alias_payshap', 'PayShap', '+27'),
  ]),
  country('EG', 'Egypt', 'EGP', 'Africa', '+20', [
    ibanBank('EG38 0019 0005 0000 0000 2631 8000 2'),
    wallet(['Vodafone Cash', 'Orange Cash', 'Etisalat Cash'], '+20'),
    {
      id: 'alias_instapay',
      kind: 'alias',
      label: 'InstaPay',
      description: 'Pay to an InstaPay address (IPA)',
      eta: 'Within minutes',
      fields: [{ name: 'ipa', label: 'InstaPay address', placeholder: 'name@instapay', validator: 'instapay' }],
    },
  ]),
  country('MA', 'Morocco', 'MAD', 'Africa', '+212', [
    {
      id: 'bank_rib',
      kind: 'bank',
      label: 'Bank account',
      description: '24-digit RIB',
      eta: '1 business day',
      fields: [{ name: 'rib', label: 'RIB', placeholder: '011780000012345678901234', validator: 'digits', min: 24, max: 24 }],
    },
  ]),
  country('SN', 'Senegal', 'XOF', 'Africa', '+221', [
    wallet(['Wave', 'Orange Money', 'Free Money'], '+221'),
    ibanBank('SN65 SN01 0015 2000 0485 0090 0035'),
  ]),

  /* ---------------- Asia ---------------- */
  country('IN', 'India', 'INR', 'Asia', '+91', [
    {
      id: 'alias_upi',
      kind: 'alias',
      label: 'UPI',
      description: 'Pay to a UPI ID (VPA)',
      eta: 'Within minutes',
      fields: [{ name: 'vpa', label: 'UPI ID', placeholder: 'name@okbank', validator: 'upi' }],
    },
    {
      id: 'bank_imps',
      kind: 'bank',
      label: 'Bank account',
      description: 'IFSC and account number (IMPS)',
      eta: 'Within minutes',
      fields: [
        { name: 'ifsc', label: 'IFSC', placeholder: 'HDFC0001234', validator: 'ifsc' },
        accountNumber(9, 18, '50100012345678'),
      ],
    },
  ]),
  country('PK', 'Pakistan', 'PKR', 'Asia', '+92', [
    ibanBank('PK36 SCBL 0000 0011 2345 6702'),
    wallet(['JazzCash', 'Easypaisa'], '+92'),
    phoneAlias('alias_raast', 'Raast', '+92'),
  ]),
  country('PH', 'Philippines', 'PHP', 'Asia', '+63', [
    wallet(['GCash', 'Maya'], '+63'),
    {
      id: 'bank_ph',
      kind: 'bank',
      label: 'Bank account',
      description: 'InstaPay / PESONet',
      eta: 'Within minutes',
      fields: [
        bankSelect(['BDO Unibank', 'BPI', 'Metrobank', 'Landbank', 'Security Bank', 'UnionBank']),
        accountNumber(10, 16, '001234567890'),
      ],
    },
  ]),
  country('CN', 'China', 'CNY', 'Asia', '+86', [
    {
      id: 'wallet_cn',
      kind: 'wallet',
      label: 'Mobile wallet',
      description: 'Alipay, Weixin Pay',
      eta: 'Within minutes',
      fields: [
        providerField(['Alipay', 'Weixin Pay'], 'Wallet provider'),
        phoneField('+86', 'Wallet-registered phone'),
      ],
    },
    {
      id: 'bank_cn',
      kind: 'bank',
      label: 'Bank card (UnionPay)',
      description: 'Deposit to a UnionPay debit card account',
      eta: '1 business day',
      fields: [
        bankSelect(['ICBC', 'China Construction Bank', 'Agricultural Bank of China', 'Bank of China', 'China Merchants Bank']),
        { name: 'cardNumber', label: 'UnionPay card number', placeholder: '6222 0000 0000 0000', validator: 'digits', min: 16, max: 19 },
      ],
    },
  ]),
  country('JP', 'Japan', 'JPY', 'Asia', '+81', [
    {
      id: 'bank_zengin',
      kind: 'bank',
      label: 'Bank account',
      description: 'Bank code, branch code and account number (Zengin)',
      eta: 'Same day',
      fields: [
        { name: 'bankCode', label: 'Bank code', placeholder: '0001', validator: 'digits', min: 4, max: 4 },
        { name: 'branchCode', label: 'Branch code', placeholder: '001', validator: 'digits', min: 3, max: 3 },
        accountNumber(7, 7, '1234567'),
      ],
    },
  ]),
  country('SG', 'Singapore', 'SGD', 'Asia', '+65', [
    {
      id: 'alias_paynow',
      kind: 'alias',
      label: 'PayNow',
      description: 'Pay to a PayNow-registered mobile number',
      eta: 'Within minutes',
      fields: [phoneField('+65', 'PayNow mobile number')],
    },
    {
      id: 'bank_sg',
      kind: 'bank',
      label: 'Bank account',
      description: 'FAST transfer',
      eta: 'Within minutes',
      fields: [bankSelect(['DBS / POSB', 'OCBC', 'UOB', 'Standard Chartered', 'HSBC']), accountNumber(9, 12, '1234567890')],
    },
  ]),
  country('HK', 'Hong Kong', 'HKD', 'Asia', '+852', [
    {
      id: 'alias_fps',
      kind: 'alias',
      label: 'FPS',
      description: 'Faster Payment System — phone or email',
      eta: 'Within minutes',
      fields: [{ name: 'handle', label: 'FPS phone or email', placeholder: '+852 …', validator: 'emailOrPhone' }],
    },
    {
      id: 'bank_hk',
      kind: 'bank',
      label: 'Bank account',
      description: 'Bank code + account number',
      eta: 'Same day',
      fields: [
        { name: 'bankCode', label: 'Bank code', placeholder: '004', validator: 'digits', min: 3, max: 3 },
        accountNumber(6, 12, '123456789'),
      ],
    },
  ]),
  country('AE', 'United Arab Emirates', 'AED', 'Asia', '+971', [
    ibanBank('AE07 0331 2345 6789 0123 456'),
    phoneAlias('alias_aani', 'Aani', '+971'),
  ]),
];

export const COUNTRY_BY_CODE: Record<string, Country> = Object.fromEntries(COUNTRIES.map((c) => [c.code, c]));

export const REGIONS: Region[] = ['Europe', 'Americas', 'Africa', 'Asia'];

export function getCountry(code: string): Country {
  const found = COUNTRY_BY_CODE[code];
  if (!found) throw new Error(`Unsupported country ${code}`);
  return found;
}

export function getPayoutMethod(countryCode: string, methodId: string): PayoutMethod | undefined {
  return COUNTRY_BY_CODE[countryCode]?.payoutMethods.find((m) => m.id === methodId);
}

/** Converts an ISO alpha-2 code to its flag emoji ("EU" works too). */
export function flagEmoji(iso2: string): string {
  return iso2
    .toUpperCase()
    .replace(/./g, (ch) => String.fromCodePoint(127397 + ch.charCodeAt(0)));
}

export const PURPOSES = [
  'Family support',
  'Education / tuition',
  'Medical expenses',
  'Gift',
  'Savings / investment',
  'Rent or property',
  'Paying for goods or services',
  'Salary / payroll',
  'Other',
];
