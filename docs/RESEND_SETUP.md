# Resend setup

The enquiry forms are finished. They start to work when two values are set. No source
code has to be changed.

| Name | What it is | Example of the form (not a real value) |
|---|---|---|
| `RESEND_API_KEY` | Key from the company's Resend account | `re_…` |
| `ENQUIRY_FROM` | A sender address on a domain that is verified in Resend | `website@verified-domain` |
| `ENQUIRY_TO` | Optional, for tests: one mailbox that gets every enquiry instead of the company | `you@your-domain` |

The company's mailboxes are in `src/config/business.js`. Everything about a home, a stay, an
existing reservation or an offer goes to reservations@holidayhomehost.ae, everything else to
info@holidayhomehost.ae. The rule is `isForReservations` in `lib/shared/enquiry.mjs`. When a visitor
replies to the confirmation, the reply goes to the same mailbox.

Never put `VITE_` in front of these names: Vite would copy the value into the public site.
While one is missing or malformed, visitors see a notice and the phone number instead of
the form.

**Publish the approved privacy policy first** (`LEGAL_PAGES.md`). The forms collect
personal information. On the public website (Vercel "Production") they therefore stay off
until `/privacy-policy` has its approved text, even when the values are set. A preview
deployment and your own computer are not affected, so everything can be tested before.
The rule is in `lib/enquiry/handler.mjs` and relies on `VERCEL_ENV`, which Vercel sets by
itself. Another host would need its own rule.
The sentence "I have read the Privacy Policy" with its link then joins the consent box by itself.

**State: no real email has been sent.** Account, domain and sender address are missing. See
`PRODUCTION_CREDENTIALS_CHECKLIST.md`.

## 1. Account

1. Create the account at resend.com in the company's name, not in a private one.
2. Check the limits of the plan. **Each enquiry sends two emails**: one to the company, one to the visitor. Resend has a daily and a monthly limit.

## 2. Domain and DNS

Without a verified domain, Resend sends only to the account owner's own address.

1. Resend > Domains > Add Domain. Resend recommends a subdomain, for example `send.holidayhomehost.ae` or `mail.holidayhomehost.ae`. It keeps the company's normal email separate.
2. Resend shows the DNS records of this domain. Copy them exactly from there. Typical ones:

| Purpose | Type | Name |
|---|---|---|
| Signature (DKIM) | TXT | `resend._domainkey` |
| Sender check (SPF) | TXT | `send` |
| Returned mail (SPF) | MX | `send` |
| Policy (DMARC), recommended | TXT | `_dmarc` |

   Newer domains may show CNAME records instead. Then use those.
3. Add them where the domain's DNS is managed. The live website is behind Cloudflare, so look there first. Set the records to "DNS only". Do not change existing MX records of the main domain: they deliver the company's email.
4. Many providers add the domain to the name by themselves. Then enter only `send`, not `send.holidayhomehost.ae`.
5. Press "Verify DNS Records" in Resend. It often takes minutes, and at most about 72 hours.

`ENQUIRY_FROM` must use exactly the verified domain. If only the subdomain is verified, an
address on the main domain is refused.

## 3. API key

Resend > API Keys > Create. Permission: **Sending access**, limited to this domain. The key
is shown once. Put it straight into Vercel or `.env.local`, never into a message or the code.

## 4. Local test

1. Add the values to `.env.local` in the project folder. Git ignores this file.
2. Stop `npm run dev` and start it again.
3. Open `http://localhost:5173/api/enquiry`. It must say `"available":true`.
4. Send one message from `/contact` with an address of your own. **This sends real
   emails, to the company's mailboxes unless `ENQUIRY_TO` holds one of yours.**

## 5. Vercel

1. Project > Settings > Environment Variables. Add the names. Choose "Preview" first, with your own mailbox in `ENQUIRY_TO`. Mark the key as sensitive.
2. Redeploy. New values only reach new deployments.
3. Test on the preview address (section 6).
4. Publish the approved privacy policy. Then add the values for "Production", without `ENQUIRY_TO`, and redeploy.

## 6. Test list

| Step | Expected |
|---|---|
| `/contact`, `/property-owners`, `/partnerships`: send one message each | "Your enquiry has been received", with a reference |
| Company mailboxes | One email per message, with the reference, type, time, all fields, consent and page. One about a home arrives at reservations@, the others at info@ |
| Press "Reply" in it | The answer goes to the visitor |
| Visitor mailbox | "We've received your enquiry — Holiday Home Host", not in the spam folder |
| Remove `ENQUIRY_FROM`, redeploy the preview | The form gives way to the phone number |

## How it works

| Part | File |
|---|---|
| Form, used on all pages | `src/components/EnquiryForm.jsx` |
| Fields and checks, for browser and server | `lib/shared/enquiry.mjs` |
| Country and number, calendar, list of rentals | `PhoneField.jsx`, `DatePicker.jsx`, `Picker.jsx` in `src/components/` |
| Telephone rules (library `libphonenumber-js`), dates and times | `lib/shared/phone.mjs`, `lib/shared/contactTime.mjs` |
| Name of the chosen rental, from Lodgify | `lib/enquiry/findHome.mjs` |
| Endpoint | `api/enquiry.js` → `lib/enquiry/handler.mjs` |
| The two email templates | `lib/enquiry/emails.mjs` |
| The only place that calls Resend | `lib/enquiry/sendWithResend.mjs` |

| Page | Form | `kind` |
|---|---|---|
| `/contact` | General, homes, existing reservations, offers | `contact` |
| `/property-owners` | Owners: management, post-handover, setup, reporting, conversion, existing owners | `owner` |
| `/partnerships` | Agencies, travel businesses, service providers | `partner` |

The other pages link to these with the right choice already made (`src/content/enquiryLinks.js`).

## Fields and rules

Every rule runs in the browser to help, and again on the server, which decides.

| Field | Needed | Rule |
|---|---|---|
| Email Address | Yes | One valid address, up to 200 characters, trimmed |
| First Name, Last Name | Yes | Up to 60 characters each |
| Phone Number | Yes | Valid for the chosen country. Sent as an international number, for example `+971…`. India is chosen first, the UAE and India lead the list |
| Preferred Contact Date | Yes | Today to 180 days ahead, by the date in the UAE |
| Preferred Contact Time | Yes | 09:00 AM to 08:00 PM every 30 minutes, or "Anytime during business hours". Not a time that has passed |
| Rental (`contact`) | Yes | A home that Lodgify lists now, or "General Enquiry — Not sure which property". The list updates by itself, and numbers are never shown |
| What is it about? (`contact`) | No | One of the list. Without it, a chosen home means "Booking a Stay" |
| Property details, services (`owner`); company, type (`partner`) | Only the type of business | One of the list, or up to 120 characters |
| How can we help you? | No | Up to 2,000 characters |
| Consent | Yes | Not ticked at first |

Date and time are a wish. The form and the emails say that they are not an appointment.

**reCAPTCHA is not used**, and the site does not say so. It is optional: it needs a site key, a
secret, an entry in the security policy and a line in the privacy policy.

**Order.** The company's email goes first. Only when Resend accepts it does the visitor see
"sent". Then the confirmation follows. If only the confirmation fails, the enquiry still
counts as sent, the page does not mention a confirmation, and the log says `CONFIRMATION_NOT_SENT`.

**Repeats.** A passing fault is tried once more by the server. When it still fails, the text
stays in the form and the visitor can try again. Every try carries the same ID and time, so
Resend recognises it for 24 hours and does not send it twice.

**Abuse.** Five messages in ten minutes per visitor, two confirmations an hour per address
and 40 an hour in total. These counts live in one server instance (see `PRODUCTION.md`,
Firewall). The confirmation repeats nothing that was typed in, so nobody can send their own
words to a stranger. A hidden field stops simple robots. Other websites are refused.

"Accepted" means that Resend took the email. Resend > Emails shows whether it arrived.

## Problems

The visitor sees the same careful message in every case. The reason is in Vercel > Logs,
as a `code` with a request ID and without personal information:

| `code` | Reason | What to do |
|---|---|---|
| `ENQUIRY_UNAVAILABLE` | A value is missing or malformed, or the public website has no privacy policy yet | Check all three names and values, and `/privacy-policy`. Then redeploy |
| `CONFIRMATION_NOT_SENT` | The company got the enquiry, but the visitor's copy failed or reached its limit | Nothing. The line before gives the reason, if Resend refused it |
| `EMAIL_KEY_REJECTED` | Key wrong, deleted or suspended | Create a new key |
| `EMAIL_SENDER_NOT_VERIFIED` | Domain not verified, or another one in `ENQUIRY_FROM` | Compare the address with the verified domain |
| `EMAIL_REFUSED` | Resend does not accept a field, often an address | Check `ENQUIRY_TO` and `ENQUIRY_FROM`. For "email to visitor": the visitor's address |
| `EMAIL_QUOTA_USED_UP` | Daily or monthly limit | Wait or change the plan |
| `EMAIL_TOO_FAST`, `EMAIL_SERVICE_DOWN`, `EMAIL_NO_CONNECTION` | Passing fault, already tried twice | Check Resend's status page if it stays |
| `EMAIL_IN_PROGRESS` | The same message was being sent at that moment | Nothing |
| `EMAIL_REUSED_ID` | An ID came back with other content | Should not happen. Keep the request ID and check the code |
| `EMAIL_UNCLEAR_ANSWER` | Resend answered without a message ID | Look in Resend > Emails whether it was sent |

Accepted but not in the mailbox: look in Resend > Emails for "bounced" or "suppressed", then
in the spam folder.
