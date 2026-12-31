# Production credentials checklist

State of 31 December 2026, from the project files and the running development site. No
value is written here. Never send one by message or put it in the code.

"Not found" means: not in this project or its `.env.local`. The settings of a Vercel
account cannot be seen from the project, so check them there.

| Integration | Required item | Current state | Who must provide it | Required before |
|---|---|---|---|---|
| Lodgify | `LODGIFY_API_KEY` | Works in development (`.env.local`). The client's production project does not exist yet | Client, owner of the Lodgify account | First deployment |
| Resend | Account in the company's name | Not found | Client | Any real email |
| Resend | `RESEND_API_KEY`, "Sending access" only | **Not found** | Client or developer, from that account | Any real email |
| Resend | Verified sender domain (DKIM, SPF, best with DMARC) | Not done | Whoever manages the DNS | Any real email |
| Resend | `ENQUIRY_FROM`, an address on that domain | **Not found, and not chosen** | Client | Any real email |
| Resend | `ENQUIRY_TO` | Optional, for tests. Leave it empty in production | Developer | – |
| Vercel | Project in the client's account, with the values above for "Production" | Not created. The current project is the developer's test site | Client creates the account | Launch |
| Vercel | Firewall rate limits | Not set. See `PRODUCTION.md` | Developer, in the client's project | Launch |
| Domain | DNS access for holidayhomehost.ae (behind Cloudflare) | Not available to the developer, as far as the project shows | Client | Resend, and the move of the domain |
| Domain | Primary domain and www redirect in Vercel | Not done. The old website is still there | Developer, with the client's DNS access | Launch |
| GitHub | New private repository without the old history | Not created | Client | Launch |
| Analytics | GA4 property and measurement ID | Not found. No analytics code on the site. It would need a change of the security policy, and probably cookie consent | Client decides | Optional |
| Search Console | Verified domain, sitemap sent | Not done | Client, with DNS access | Soon after launch |
| reCAPTCHA | Site key and secret | **Not used, and the site does not claim it.** Spam protection today: hidden field, origin check, limits | Client decides | Optional |
| Approval | Published privacy policy | Not approved. The public website refuses enquiries until then | Client, with an adviser | Public enquiry forms |

**Status of email delivery: BLOCKED.** The code is finished and tested against a stand-in for
Resend. No real email has been sent.

`VITE_FORMSPREE_ENDPOINT` in the developer's `.env.local` is left over from the first version.
Nothing reads it, and it can be removed.

Check the local values without showing them: `node scripts/check-env.mjs`.
