import { getApprovedBusinessValue } from "../../src/config/business.js";

/** Fixed on purpose. Nothing a visitor sends can change where a request goes. */
const RESEND_URL = "https://api.resend.com/emails";
const TIMEOUT_MS = 5_000;
const RETRY_DELAY_MS = 400;
const ADDRESS = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]{2,}$/;

/** "Name <a@b.com>" → "a@b.com". The display name is always our own. */
const plainAddress = (value) => (/<([^<>]+)>$/.exec(value ?? "")?.[1] ?? value ?? "").trim();

/**
 * Reads the server settings. Enquiries go to the approved company addresses. ENQUIRY_TO
 * is optional and sends all of them to one other mailbox, for tests. A half-finished
 * or misspelt setup counts as "not configured" instead of losing messages.
 *
 * @returns {null | { apiKey: string, from: string, to: string, bookingsTo: string }}
 */
export function readSettings(env) {
  const apiKey = env.RESEND_API_KEY?.trim() ?? "";
  const other = plainAddress(env.ENQUIRY_TO?.trim());
  const to = other || getApprovedBusinessValue("generalEmail");
  const bookingsTo = other || getApprovedBusinessValue("bookingEmail") || to;
  const from = plainAddress(env.ENQUIRY_FROM?.trim());
  return /^re_[\w-]{8,}$/.test(apiKey) && [to, bookingsTo, from].every((address) => ADDRESS.test(address ?? "")) ? { apiKey, from, to, bookingsTo } : null;
}

/* Why Resend did not take an email. For the log only: a code, never Resend's own text. */
async function readRefusal(response) {
  const name = await response.json().then((body) => body?.name, () => null);
  const { status } = response;
  if (status === 409) return { code: name === "concurrent_idempotent_requests" ? "EMAIL_IN_PROGRESS" : "EMAIL_REUSED_ID", retry: name === "concurrent_idempotent_requests" };
  if (status === 429) return { code: name === "rate_limit_exceeded" ? "EMAIL_TOO_FAST" : "EMAIL_QUOTA_USED_UP", retry: name === "rate_limit_exceeded" };
  if (status === 401) return { code: "EMAIL_KEY_REJECTED", retry: false };
  if (status === 403) return { code: /key/.test(name ?? "") ? "EMAIL_KEY_REJECTED" : "EMAIL_SENDER_NOT_VERIFIED", retry: false };
  if (status >= 500) return { code: "EMAIL_SERVICE_DOWN", retry: true };
  return { code: "EMAIL_REFUSED", retry: false }; // for example an address that Resend does not accept
}

async function attempt({ settings, email, key, fetchImpl }) {
  let response;
  try {
    response = await fetchImpl(RESEND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${settings.apiKey}`, "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify({ from: `Holiday Home Host <${settings.from}>`, ...email }),
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return { accepted: false, code: "EMAIL_NO_CONNECTION", retry: true }; // the reason could hold private details
  }
  if (!response.ok) return { accepted: false, status: response.status, ...(await readRefusal(response)) };
  const id = await response.json().then((answer) => answer?.id, () => null);
  return typeof id === "string" && id ? { accepted: true } : { accepted: false, status: response.status, code: "EMAIL_UNCLEAR_ANSWER", retry: false };
}

/**
 * The one place that sends email. `accepted` is true only when Resend confirmed that
 * it took the message, which does not mean that it reached the mailbox.
 *
 * A passing fault is tried once more. That cannot send twice: Resend answers the same
 * `key` with the same content by repeating its first answer (for 24 hours).
 *
 * @param {{ settings: object, email: { to: string[], reply_to: string, subject: string, text: string, html: string }, key: string }} options
 * @returns {Promise<{ accepted: boolean, code?: string, status?: number }>}
 */
export async function sendWithResend({ settings, email, key, fetchImpl = globalThis.fetch, retryDelayMs = RETRY_DELAY_MS }) {
  const first = await attempt({ settings, email, key, fetchImpl });
  if (!first.retry) return first;
  await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
  return attempt({ settings, email, key, fetchImpl });
}
