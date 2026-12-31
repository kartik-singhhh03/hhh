# Legal pages

No legal text has been written. While a page has no approved text, its address
shows "page not found" and nothing links to it.

| Page | Address | Status | Blocks launch |
|---|---|---|---|
| Privacy policy | `/privacy-policy` | Waiting for approved text | **Yes** |
| Cancellation and refund policy | `/cancellation-policy` | Waiting for approved text. It must match the policy that Lodgify shows at checkout | **Yes**, or a decision to rely on the Lodgify checkout alone |
| Website terms | `/website-terms` | Waiting for approved text | To be decided by the client's adviser |
| Cookie policy | `/cookie-policy` | Waiting. First list the cookies the site and its services really set | To be decided by the client's adviser |
| Licence information | `/licence` | The company registration is confirmed and shown in the footer. A page of its own waits for permits of the homes, if there are any | To be decided by the client |
| Guest booking terms | `/booking-terms` | Published. It explains where to find the terms and is not the terms | Final terms are missing |
| Security deposit | `/security-deposit` | Published in approved general words, without an amount | Final policy is missing |

## Questions the approved texts must answer

- **Privacy:** who is responsible, contact address, what is collected (enquiry forms, server logs), why, for how long, who receives it (Vercel, Resend, Lodgify, Google Fonts), transfers abroad, rights and how to use them.
- **Cancellation and refunds:** until when a guest can cancel, what is refunded and how, date changes, no-shows, cancellation by the company, and long stays. `/booking-terms` can link to the page once it exists.
- **Website terms:** who runs the site, use of content, accuracy of information and estimates, links to Lodgify, governing law.
- **Cookies:** every cookie or similar storage, its purpose and lifetime, and how to choose.
- **Licence:** issuing authority, number, licence holder, validity, and which homes it covers.

## Publish a page

Add the approved text to `body` in `src/content/legalPages.js` as a list of
`{ heading, paragraphs }`. The page and its footer link then appear. The
enquiry forms of the public website wait for the privacy policy (`RESEND_SETUP.md`). Update the
matching test in `tests/business.test.jsx`.
