# Holiday Home Host

Website of Holiday Home Host FZ-LLC: holiday homes in Ras Al Khaimah, and holiday home
management for owners. Homes, photos, prices and availability come live from Lodgify.
Guests finish the booking and pay on Lodgify's checkout.

React 18, Vite 5, plain JavaScript, server functions on Vercel. Node 20.19 or newer.

## Run it

```bash
npm install
cp .env.example .env.local      # then add LODGIFY_API_KEY
npm run dev                     # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm test` | All tests. Never calls Lodgify or Resend |
| `npm run lint` | Code rules |
| `npm run build` | Production build into `dist/` |
| `node scripts/check-env.mjs` | Checks the settings, without showing a value |
| `node scripts/smoke-live.mjs` | Compares the site with the real Lodgify account. Only reads |

## Settings

Server-side only, in `.env.local` or in Vercel. Never with a `VITE_` prefix.

| Name | Needed for |
|---|---|
| `LODGIFY_API_KEY` | Homes, prices, availability, booking |
| `RESEND_API_KEY`, `ENQUIRY_FROM` | Enquiry forms. Until then the forms give the phone number. `ENQUIRY_TO` is optional, for tests |

## Where things are

| Folder | Content |
|---|---|
| `api/` | Server functions: properties, availability, quote, search, checkout, enquiry |
| `lib/lodgify/`, `lib/enquiry/` | Server code for Lodgify and for email |
| `lib/shared/` | Dates, money, stay rules and form checks, for server and browser |
| `src/pages/`, `src/components/` | The website |
| `src/content/`, `src/config/business.js` | Texts, approved company details, unpublished pages |
| `tests/` | Automated tests |

## Documents

| File | Subject |
|---|---|
| [CLIENT_REQUIREMENTS_TRACEABILITY.md](docs/CLIENT_REQUIREMENTS_TRACEABILITY.md) | Every requirement, its status and proof |
| [END_TO_END_BUSINESS_FLOW_AUDIT.md](docs/END_TO_END_BUSINESS_FLOW_AUDIT.md) | What works from start to end, how it was checked, what blocks the launch |
| [PRODUCTION_CREDENTIALS_CHECKLIST.md](docs/PRODUCTION_CREDENTIALS_CHECKLIST.md) | Accounts, keys and access that are missing |
| [IMAGE_SOURCES.md](docs/IMAGE_SOURCES.md) | Sources and licences of the destination photos, icon and flags |
| [PENDING_CLIENT_APPROVALS.md](docs/PENDING_CLIENT_APPROVALS.md) | What the client still has to supply or approve |
| [PRODUCTION.md](docs/PRODUCTION.md) | New GitHub and Vercel accounts, domain, firewall, monitoring |
| [LODGIFY_INTEGRATION.md](docs/LODGIFY_INTEGRATION.md) | How Lodgify is connected |
| [RESEND_SETUP.md](docs/RESEND_SETUP.md) | Email for the enquiry forms |
| [PENDING_PROPERTY_CONTENT.md](docs/PENDING_PROPERTY_CONTENT.md) | Property texts that wait for approval |
| [LEGAL_PAGES.md](docs/LEGAL_PAGES.md) | Unpublished legal pages |
| [BUSINESS_CLAIMS.md](docs/BUSINESS_CLAIMS.md) | Claims that were removed, and why |
