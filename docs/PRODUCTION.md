# Production checklist

## What is left, in this order

**Client, in writing:** privacy policy; website terms; cancellation, payment and deposit
terms; fees and the passport process (`PENDING_PROPERTY_CONTENT.md`); permission for
the photos; the short property texts.

Every open question, with its place in the code: `PENDING_CLIENT_APPROVALS.md`.

**Accounts and keys, one by one:** `PRODUCTION_CREDENTIALS_CHECKLIST.md`. **What works from start to
end:** `END_TO_END_BUSINESS_FLOW_AUDIT.md`. The website is not ready for the public before those
items are done.

**You, in accounts:** the new GitHub repository and Vercel project (section "Fresh start"); Resend account and DNS
(`RESEND_SETUP.md`); the environment variables below; the domain and its www redirect; the
firewall rules; one test booking path on the live address up to Lodgify's checkout page.

State of 31 December 2026. The phone numbers, WhatsApp, email addresses and the company
registration are confirmed and live in `src/config/business.js`. Nothing in this list was changed on a live account.

## Fresh start in the client's accounts

The current GitHub repository and Vercel project are for development only. The production
website gets a new repository **without the old history**, because old commits hold private
information (last section).

1. Commit the finished work locally. `git status --short` may then show only your own files.
2. Export exactly the committed files into a new, empty folder. This leaves out the history, `.env.local`, `node_modules` and everything that Git ignores. In the project folder, in PowerShell or Git Bash:

        git archive --format=zip --output=../hhh-production.zip HEAD

   Unpack the zip into a new folder, for example `holiday-home-host-production`. It must not contain a `.git` folder.
3. In the new folder: `npm ci`, `npm test`, `npm run lint`, `npm run build`.
4. In the client's GitHub account, create an empty **private** repository, without a README. Then, in the new folder:

        git init -b main
        git add -A
        git status --short        # read the list: no .env.local, no dist, no node_modules
        git commit -m "Initial production version"
        git log --oneline         # must show exactly one commit
        git remote add origin <address of the client's new repository>
        git push -u origin main

5. In the client's Vercel account: Add New > Project > import that repository. Framework "Vite", build `npm run build`, output `dist`. `vercel.json` holds the rest. The function limit of 30 seconds for two endpoints must be allowed by the plan.
6. Add `LODGIFY_API_KEY` (next section) and redeploy. Consider a new Lodgify key for production, and check first which other systems use the old one.
7. Check the `vercel.app` address: homes, prices, a search, one booking up to Lodgify's checkout page. Pay nothing.
8. Firewall rules (below). Then the domain and the www redirect. The current website and the company's email use the same domain, so note every DNS record before a change and leave the MX records alone.
9. When the client's website runs, the personal Vercel project can be taken offline, and the old repository made private.

The company's own commit history starts at step 4. Keep the old repository as a private archive.

## Settings in Vercel

| Name | Needed for | Note |
|---|---|---|
| `LODGIFY_API_KEY` | Prices, calendar, booking | Mark as sensitive |
| `RESEND_API_KEY`, `ENQUIRY_FROM` | Enquiry forms | Both, and only after the privacy policy is published. See `RESEND_SETUP.md` |
| `ENQUIRY_TO` | Tests only | Leave it empty in production. It sends every enquiry to one other mailbox |

`node scripts/check-env.mjs` checks the values in `.env.local` without showing them.

There is no `CORS_ORIGINS`. The site and its API share one address, so the API sends no
CORS permission and browsers refuse calls from other websites. Never use a `VITE_` prefix.

## Address

The official address is `https://holidayhomehost.ae`, without www. Canonical links, the
sitemap, `robots.txt` and the social preview use it (`SITE_ORIGIN` in `src/lib/seo.js`).
In Vercel, set it as the primary domain and let `www.holidayhomehost.ae` and the
`vercel.app` address redirect to it. Then send the sitemap to Google Search Console.
Add a new home to `public/sitemap.xml` when it opens.

## Firewall

The limits in `lib/config/system.mjs` are counted in the memory of one server instance.
Vercel can run several, so they slow down simple abuse and are NOT a limit for the whole
site. Add rate-limit rules in Vercel > Firewall, by visitor IP:

| Path | Suggested limit |
|---|---|
| `/api/enquiry` (POST) | 5 in 10 minutes |
| `/api/checkout` | 20 a minute |
| `/api/quote` | 40 a minute |
| `/api/search` | 20 a minute. One search asks Lodgify about every home |
| `/api/` (all) | 400 a minute. Many phones can share one address |

Check which rules the plan includes. Start with "Log", then switch to "Deny".

## Security policy

`vercel.json` sends a Content-Security-Policy. It allows scripts from this site only, plus
the one inline script in `index.html` by its fingerprint. After changing that script, run
the tests: the failing one shows that the fingerprint must be updated. A new outside
service (analytics, map, chat) needs an entry there, and probably cookie consent.

## Pictures

Every file in `public/` can be opened by its address. The build leaves out the files in
`vite.withheldAssets.mjs`: three show the building's name, one is the founder's unapproved
photo, two show an unidentified resort. Git ignores them too. The originals stay in the
developer's own folder and do not reach a new repository. A picture with the same name can stay in a browser for a day. Use a
new name when it must change at once.

The destination photos (`rak-*.webp`) have a licence that asks for credits. They are on
`/explore-rak` and in `IMAGE_SOURCES.md`. Keep both while the photos are used.

## Browser icon

`public/favicon.*`, `favicon-16.png`, `favicon-32.png` and `apple-touch-icon.png` show the HHH
monogram. Browsers keep an old icon for a long time: test in a private window.

## WhatsApp

The button and all WhatsApp links use +971 58 501 8581, confirmed on 31 December 2026. Test
the link once on a phone after the deployment. To change the number, change `whatsappNumber`
in `src/config/business.js`, digits only. The tests name the number, so they need it too.

## Social previews

WhatsApp, Facebook and LinkedIn do not run JavaScript, so every shared link shows the
homepage's title and picture. Different previews per home need server-rendered pages.

## Deploy

1. `npm ci`, `npm test`, `npm run lint`, `npm run build`.
2. `node scripts/smoke-live.mjs` compares prices, calendar and checkout links with Lodgify. It only reads.
3. Push to the client's repository. Vercel builds with `npm run build` into `dist`. Check the preview on a phone before promoting it.
4. To go back: Vercel > Deployments > an earlier one > Promote.

## Watch it

- Vercel > Logs, filter `"level":"error"`. Entries hold an operation, a code and a request ID, never names, messages or keys. Codes starting with `EMAIL_` are explained in `RESEND_SETUP.md`, the others in `LODGIFY_INTEGRATION.md`.
- An outside monitor can call `/api/properties` and `/api/enquiry` every few minutes. Expect 200. `"stale":true` means Lodgify did not answer and prices are hidden.
- Resend > Emails, for bounced messages.

## Private information in the Git history

Old commits on GitHub contain a flat number, exact coordinates, the building's name, three
photos of its sign and an unapproved portrait. The current files no longer hold the first
two, and the pictures are no longer tracked. The history still has them, so the client's
repository must start without it (section "Fresh start"), and the old one should be private.
