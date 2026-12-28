/**
 * Legal pages that wait for the company's approved text. While `body` is null, the
 * address shows "page not found" and no menu or footer links to it. To publish
 * one, add the approved text as a list of { heading, paragraphs }.
 * The outline and open questions are in docs/LEGAL_PAGES.md.
 */
export const LEGAL_PAGES = [
  { path: "/privacy-policy", title: "Privacy Policy", description: "How Holiday Home Host FZ-LLC handles personal information.", body: null },
  { path: "/cancellation-policy", title: "Cancellation and Refund Policy", description: "When a stay can be cancelled or changed, and what is refunded.", body: null },
  { path: "/website-terms", title: "Website Terms", description: "Terms for using the Holiday Home Host website.", body: null },
  { path: "/cookie-policy", title: "Cookie Policy", description: "How the Holiday Home Host website uses cookies.", body: null },
  { path: "/licence", title: "Licence Information", description: "Licence details of Holiday Home Host FZ-LLC.", body: null },
];

/** The enquiry forms of the public website wait for this page. See lib/enquiry/handler.mjs. */
export const PRIVACY_POLICY = LEGAL_PAGES[0];

export const isPublished = (page) => Array.isArray(page.body) && page.body.length > 0;
