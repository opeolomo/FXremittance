# FXRemit — cross-border payments prototype

Responsive web front end for sending money across currencies. The sender pays from a **bank account or card**. The beneficiary gets paid to a **bank account, mobile wallet or payment alias** (Pix, UPI, PayNow, Zelle, Interac, FPS, Swish, M-Pesa and others).

This is the MVP UI. FX uses publicly quoted mid-market rates. Payments, KYC and payouts are mocked behind interfaces so real systems can be connected later.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests: pricing, validators, reference data
npm run build      # type-check and production build in dist/
```

## Deploy to Render

`render.yaml` is a [Render Blueprint](https://render.com/docs/blueprint-spec) that deploys the app as a static site:

- build: `npm ci && npm run build` on Node 22; publishes `./dist`
- long-term caching for hashed assets, `no-cache` for `index.html`
- security headers, including a Content-Security-Policy that only allows the FX rate feeds and the flag CDN. If you add a rate provider, add its host to `connect-src`.

In the Render Dashboard: **New → Blueprint**, connect this repository, choose the branch, and click **Apply**. Render rebuilds on every push to that branch. No environment secrets are needed. The app uses hash routes (`/#/send`), so no rewrite rules are required.

## Coverage (26 currencies, 30 countries)

| Region | Destinations |
|---|---|
| Europe | GB, DE, FR, ES, IT, NL, CH, SE, NO, DK, PL |
| Americas | US, CA, MX, BR |
| Africa | NG, GH, KE, ZA, EG, MA, SN |
| Asia | IN, PK, PH, CN, JP, SG, HK, AE |

Each country lists its payout methods: a bank account, a mobile wallet, an alias, or a mix. Each method has its own fields and validation (IBAN mod-97, ABA checksum, CLABE checksum, sort code, IFSC, NUBAN, UPI, phone numbers and others). Currencies marked `canSend` can be used to fund a transfer.

## Structure

```
src/
  data/        currencies.ts, countries.ts   reference data: corridors, payout methods, fields
  domain/      pricing.ts                    quote engine: margin, fees, limits, rounding
               validators.ts                 account, alias and card validation
  services/    rates.ts                      public FX providers + cache + offline fallback
               payments.ts                   PaymentGateway interface + mock implementation
               recipients.ts, storage.ts     localStorage persistence (replace with an API)
  state/       RatesContext, DraftContext    live rates and the in-progress transfer
  pages/       Home, Send (4-step flow), Rates, Activity, Transfer detail, Recipients
```

## FX rates

`services/rates.ts` tries these providers in order and uses the first one that returns every supported currency:

1. ExchangeRate-API open access (`open.er-api.com`)
2. fawazahmed0 Exchange API on jsDelivr
3. The same feed on Cloudflare Pages

Rates are cached for 10 minutes. If every provider fails, the app uses stale live rates if it has them. Otherwise it uses a bundled indicative snapshot, and the UI labels it as *Indicative*. To use a commercial or liquidity-provider feed, implement `RateProvider` and put it first in `PROVIDERS`.

## Pricing (MVP defaults in `domain/pricing.ts`)

- FX margin over mid-market: 0.4% between major currencies, 0.9% when either currency is emerging
- Bank funding: $0.99 equivalent. Card funding: $0.99 + 1.5%
- Wallet payout: $0.50 equivalent
- Limits: $5 – $10,000 equivalent per transfer. Quotes are locked for 10 minutes at review
- The sender can fix either side: what they send or what the recipient gets. A fixed receive amount is grossed up and rounded so the recipient is never short

## What's mocked (integration points)

- **`PaymentGateway`** (`services/payments.ts`): transfer creation, plus a status timeline simulated from elapsed time. Replace it with the pay-in (card acquirer or open banking), FX execution and payout-rail integrations.
- **Card entry:** Luhn and expiry checks only. Only the card brand and last 4 digits are kept. Production must use a PCI-compliant hosted field or tokenization (for example an acquirer's drop-in UI) and must never handle the raw PAN.
- **Recipients and transfers:** stored in `localStorage`.
- Not built yet: auth, KYC/KYB, sanctions screening, and name/account verification.
