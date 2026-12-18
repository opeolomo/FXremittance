export type Region = 'Europe' | 'Americas' | 'Africa' | 'Asia';

export interface Currency {
  code: string;
  name: string;
  symbol: string;
  /** Minor-unit decimals (ISO 4217). JPY = 0, most = 2. */
  decimals: number;
  /** Whether customers can fund a transfer in this currency (MVP send-side list). */
  canSend: boolean;
  /** Pricing tier: major (tight margin) or emerging (wider margin). */
  tier: 'major' | 'emerging';
}

export type PayoutKind = 'bank' | 'wallet' | 'alias';

export type ValidatorId =
  | 'iban'
  | 'bic'
  | 'ukSortCode'
  | 'ukAccount'
  | 'abaRouting'
  | 'usAccount'
  | 'caTransit'
  | 'caInstitution'
  | 'caAccount'
  | 'clabe'
  | 'nuban'
  | 'ifsc'
  | 'upi'
  | 'pixKey'
  | 'msisdn'
  | 'email'
  | 'emailOrPhone'
  | 'digits'
  | 'instapay'
  | 'required';

export interface FieldOption {
  value: string;
  label: string;
}

export interface FieldDef {
  name: string;
  label: string;
  type?: 'text' | 'tel' | 'email' | 'select';
  placeholder?: string;
  hint?: string;
  options?: FieldOption[];
  validator?: ValidatorId;
  /** Extra args for validators, e.g. digit length range. */
  min?: number;
  max?: number;
  optional?: boolean;
}

export interface PayoutMethod {
  id: string;
  kind: PayoutKind;
  label: string;
  description: string;
  /** Indicative delivery time shown to the customer. */
  eta: string;
  fields: FieldDef[];
}

export interface Country {
  code: string; // ISO 3166-1 alpha-2
  name: string;
  currency: string;
  region: Region;
  dialCode: string;
  payoutMethods: PayoutMethod[];
}

export type FundingMethod = 'bank' | 'card';

export interface Recipient {
  id: string;
  fullName: string;
  country: string;
  currency: string;
  methodId: string;
  details: Record<string, string>;
  createdAt: string;
}

export interface RatesSnapshot {
  /** Rates expressed as units of currency per 1 USD. */
  base: 'USD';
  rates: Record<string, number>;
  source: string;
  /** When the provider published the rates (ISO). */
  asOf: string;
  /** When we fetched them (ISO). */
  fetchedAt: string;
  live: boolean;
}

export interface QuoteRequest {
  sendCurrency: string;
  receiveCountry: string;
  payoutMethodId: string;
  amount: number;
  fixedSide: 'send' | 'receive';
  funding: FundingMethod;
}

export interface Quote {
  /** Server-issued id; present once the quote has been locked by the API. */
  id?: string;
  receiveCountry?: string;
  payoutMethodId?: string;
  funding?: FundingMethod;
  fixedSide?: 'send' | 'receive';
  sendCurrency: string;
  receiveCurrency: string;
  /** Amount debited from the customer, including fees. */
  sendAmount: number;
  /** Amount the beneficiary receives. */
  receiveAmount: number;
  /** Portion of sendAmount converted. */
  convertedAmount: number;
  fee: number;
  feeBreakdown: { label: string; amount: number }[];
  midRate: number;
  customerRate: number;
  marginPct: number;
  rateSource: string;
  rateAsOf: string;
  createdAt: string;
  expiresAt: string;
}

export type TransferStatus =
  | 'awaiting_funds'
  | 'funds_received'
  | 'converting'
  | 'paid_out'
  | 'failed'
  | 'cancelled';

export interface TransferEvent {
  status: TransferStatus;
  at: string;
  note?: string;
}

export interface CardSummary {
  brand: string;
  last4: string;
}

export interface Transfer {
  id: string;
  reference: string;
  quote: Quote;
  recipient: Recipient;
  funding: { method: FundingMethod; card?: CardSummary; bankName?: string };
  purpose: string;
  createdAt: string;
  status: TransferStatus;
  /** Status history, oldest first (provided by the API). */
  events?: TransferEvent[];
}

/* ------------------------------------------------------------------ */
/* Accounts & KYC                                                      */
/* ------------------------------------------------------------------ */

export interface AccountUser {
  id: string;
  email: string;
  fullName: string;
  createdAt: string;
}

export type KycStatus = 'not_started' | 'pending' | 'approved' | 'rejected' | 'needs_info';

export type IdDocumentType = 'passport' | 'national_id' | 'driving_licence';

/** What the customer submits for identity verification. */
export interface KycSubmission {
  firstName: string;
  lastName: string;
  /** YYYY-MM-DD */
  dateOfBirth: string;
  nationality: string;
  countryOfResidence: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  postalCode: string;
  phone: string;
  occupation: string;
  sourceOfFunds: string;
  documentType: IdDocumentType;
  documentNumber: string;
  documentCountry: string;
  /** YYYY-MM-DD */
  documentExpiry: string;
}

/** What the API returns about a customer's verification (no full document number). */
export interface KycState {
  status: KycStatus;
  reason?: string;
  submittedAt?: string;
  reviewedAt?: string;
  firstName?: string;
  lastName?: string;
  countryOfResidence?: string;
  documentType?: IdDocumentType;
  documentLast4?: string;
}

export interface Me {
  user: AccountUser;
  kyc: KycState;
}
