# FXRemit — cross-border payments prototype

Responsive web app and API for sending money across currencies. The sender pays from a **bank account or card**. The beneficiary gets paid to a **bank account, mobile wallet or payment alias** (Pix, UPI, PayNow, Zelle, Interac, FPS, Swish, M-Pesa and others).

This is the MVP. FX uses publicly quoted mid-market rates. The API prices and locks quotes, stores recipients and transfers in Postgres, and tracks transfer status. Payments, KYC and payouts are simulated behind interfaces so real providers can be connected later.

## Run locally

```bash
npm install
npm run dev            # UI only, browser demo mode (no backend) → http://localhost:5173
```

With the backend (two terminals):

```bash
npm run dev:api        # API on :8080, embedded Postgres in .data/ — nothing to install
npm run dev:web        # UI on :5173, proxies /api to :8080
```

Production-style run: `npm run build:all && npm start`, then open http://localhost:8080. Set `DATABASE_URL` to use a real Postgres.

```bash
npm test               # 32 tests: pricing, validators, API (runs on embedded Postgres)
TEST_DATABASE_URL=postgres://… npm test   # API tests against a real Postgres (drops its public schema!)
npm run typecheck      # UI + server
```

## Architecture

```
Browser (React)  ──/api/v1──►  Node API (Fastify)  ──►  Postgres
                                    │
                                    ├─ RateService: public FX feeds, 10-min cache
                                    └─ Simulator: moves transfers through their lifecycle
```

- `src/domain` and `src/data` are shared by the UI and the server, so a quote priced on the server matches the preview the customer sees.
- The UI uses the API when it is built with `VITE_API_URL` (`build:all` sets it to `/api`). Without it, the UI runs as a self-contained demo that stores everything in the browser.
- In production, one service serves both the API and the built UI on the same origin, so CORS isn't needed.

## Deploy to Render

`render.yaml` is a [Render Blueprint](https://render.com/docs/blueprint-spec) that creates:

- **fxremit-app** — a Node web service. It runs `npm ci && npm run build:all`, then `npm start`, with a health check on `/api/health`.
- **fxremit-db** — a managed Postgres database. Its connection string is passed to the app as `DATABASE_URL`. Migrations run automatically on startup.

In the Render Dashboard: **New → Blueprint**, select this repository and branch, then click **Apply**. Both use the free plan. Free web services sleep after about 15 minutes idle; the first request after that takes roughly a minute. Free Postgres databases expire after 30 days. Upgrade both plans before real use.

| Env var | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | — (embedded PGlite) | Postgres connection string. TLS follows its `sslmode` |
| `DATABASE_SSL` | `false` | Force TLS for providers whose URL lacks `sslmode` |
| `SIMULATE_PROCESSING` | `true` | Sandbox processor that advances transfers |
| `PORT` | `8080` | Set by Render automatically |

## API (v1)

All `/api/v1` endpoints except `rates` need an `X-Customer-Id` header (see *Identity* below). Errors have the shape `{"error": {"code", "message", "details?"}}`.

| Method & path | Purpose |
|---|---|
| `GET /api/health` | Liveness check; also checks the database |
| `GET /api/v1/rates` | Current mid-market snapshot (units per USD), source and timestamp |
| `POST /api/v1/quotes` | Price and lock a quote: `{sendCurrency, receiveCountry, payoutMethodId, amount, fixedSide, funding}` → valid for 10 minutes |
| `GET /api/v1/quotes/:id` | Fetch a quote |
| `GET / POST /api/v1/recipients`, `DELETE /api/v1/recipients/:id` | Saved recipients. Details are validated per payout method (IBAN, CLABE, NUBAN, UPI, …) |
| `POST /api/v1/transfers` | Create a transfer from a quote. Requires an `Idempotency-Key` header. Body: `{quoteId, recipientId \| recipient{…, save?}, funding, purpose}` |
| `GET /api/v1/transfers`, `GET /api/v1/transfers/:id` | List transfers, or fetch one with its status history (`events`) |
| `POST /api/v1/transfers/:id/cancel` | Cancel a transfer that is still awaiting funds |

Guarantees:

- **Quotes** are single-use and expire after 10 minutes.
- **Transfer creation** is a single database transaction: it locks the quote and checks owner, expiry, unused, funding method, recipient country and payout method.
- **Retries** with the same `Idempotency-Key` return the original transfer (`Idempotent-Replayed: true`) instead of creating a second one, including when two identical requests race.
- **Status** follows a state machine (`src/domain/transfers.ts`): `awaiting_funds → funds_received → converting → paid_out`, with `cancelled` or `failed` as exits. Every change goes through `transitionTransfer()` and is recorded in `transfer_events`. Real provider webhooks should call the same function.
- **Card data** is limited to brand and last 4 digits. The API rejects any other card fields.

Rate limits: 300 requests per minute per IP.

## Code layout

```
src/
  data/        reference data: currencies, countries, payout methods and their fields
  domain/      pricing (quote engine), validators, transfer state machine, shared types
  services/    api.ts (HTTP client), payments.ts / recipients.ts (API or browser mock),
               rateProviders.ts (public FX feeds, shared with server), rates.ts (browser)
  state/, pages/, components/   React UI
server/src/
  app.ts       routes, request validation (zod), security headers, static UI
  db.ts        Postgres / PGlite adapter + migrations
  repo.ts      data access, transactional transfer creation, status transitions
  rates.ts     server-side rate cache    simulator.ts   sandbox lifecycle processor
  index.ts     entry point               api.test.ts    API tests
```

## Coverage (26 currencies, 30 countries)

| Region | Destinations |
|---|---|
| Europe | GB, DE, FR, ES, IT, NL, CH, SE, NO, DK, PL |
| Americas | US, CA, MX, BR |
| Africa | NG, GH, KE, ZA, EG, MA, SN |
| Asia | IN, PK, PH, CN, JP, SG, HK, AE |

Each country lists its payout methods: a bank account, a mobile wallet, an alias, or a mix. Each method has its own fields and validation (IBAN mod-97, ABA checksum, CLABE checksum, sort code, IFSC, NUBAN, UPI, phone numbers and others). Currencies marked `canSend` can be used to fund a transfer.

## FX rates

`services/rateProviders.ts` (used by the server, and by the browser in demo mode) tries these providers in order and uses the first one that returns every supported currency:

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

## Not production-ready yet

- **Identity:** the browser creates a random customer id and sends it as `X-Customer-Id`. This is a placeholder that only separates one browser's data from another's. Replace it with real authentication (login, sessions, KYC) before handling real customers or money.
- **Money movement:** the simulator stands in for pay-in (card acquirer or open banking), FX execution and payout partners. Connect each one through `PaymentGateway` (UI) and `transitionTransfer()` (server), then set `SIMULATE_PROCESSING=false`.
- **Card entry** is a format check only. Production must use a PCI-compliant hosted card field or tokenization; the raw card number must never reach this app.
- **Not built yet:** sanctions/PEP screening, transaction monitoring, recipient name checks, limits per customer, audit logging, and admin/back-office tools.
