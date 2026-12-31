# Enquiry forms

Everything about the forms, the emails and their settings is in [RESEND_SETUP.md](RESEND_SETUP.md).

| Address | Answer |
|---|---|
| `GET /api/enquiry` | `{ available }`: whether a message could be delivered |
| `POST /api/enquiry` | 200 `{ accepted: true, confirmation, reference }` only after Resend accepted the company's email. `confirmation` says whether it also accepted the visitor's |

Errors: 400 `INVALID_ENQUIRY` (with field names and codes), 429 `RATE_LIMITED`,
502 `ENQUIRY_NOT_SENT`, 503 `ENQUIRY_UNAVAILABLE`.
