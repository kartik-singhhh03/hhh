import { formatPhone, getApprovedBusinessValue } from "../../src/config/business.js";
import { ENQUIRY_LIMITS } from "../config/system.mjs";
import { LodgifyError } from "../lodgify/errors.mjs";
import { createHandler } from "../lodgify/http.mjs";
import { log as defaultLog } from "../lodgify/logger.mjs";
import { createRateLimiter } from "../lodgify/rateLimiter.mjs";
import { checkEnquiry, ENQUIRY_FORMS } from "../shared/enquiry.mjs";
import { businessEmail, visitorEmail } from "./emails.mjs";
import { readSettings, sendWithResend } from "./sendWithResend.mjs";

const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;
const PHONE = formatPhone(getApprovedBusinessValue("publicPhone"));
const DAY_MS = 86_400_000;
const invalid = (details) => new LodgifyError("INVALID_ENQUIRY", { details });

/** Vercel hands over a parsed body. The Vite dev server hands over a stream. */
async function readJson(req) {
  if (!/^application\/json\b/i.test(req.headers?.["content-type"] ?? "")) throw invalid();
  if (Number(req.headers["content-length"]) > ENQUIRY_LIMITS.maxBodyBytes) throw invalid();
  try {
    if (req.body !== undefined) {
      // Without a content-length header the size is only known now.
      const text = typeof req.body === "string" ? req.body : JSON.stringify(req.body);
      if (Buffer.byteLength(text) > ENQUIRY_LIMITS.maxBodyBytes) throw invalid();
      return JSON.parse(text);
    }
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > ENQUIRY_LIMITS.maxBodyBytes) throw invalid();
      chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw invalid();
  }
}

/** Browsers state where a request comes from. A form on another website may not use this one. */
function fromAnotherSite({ headers = {} }) {
  if (headers["sec-fetch-site"] === "cross-site") return true;
  if (!headers.origin) return false;
  const host = headers["x-forwarded-host"] ?? headers.host;
  return !URL.canParse(headers.origin) || new URL(headers.origin).host !== host;
}

/**
 * The moment the visitor pressed "send", as the browser gave it. A second try carries
 * the same one, so its email is identical and Resend does not send it twice.
 */
function readSubmittedAt(value, time) {
  const at = typeof value === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(value) ? Date.parse(value) : NaN;
  return Math.abs(at - time) < DAY_MS ? new Date(at).toISOString() : null;
}

/**
 * GET /api/enquiry says whether a message can be delivered at all.
 *
 * POST /api/enquiry takes every form of the site. It first sends the enquiry to the
 * company, and answers 200 only after the email service accepted that email. Then it
 * tries to send the visitor a confirmation. If only that fails, the enquiry still
 * counts as sent, and the answer says `confirmation: false`. The content is never logged.
 *
 * On the public website nothing is collected before the approved privacy policy is
 * published, whatever the settings say. Previews and local tests are not affected.
 */
export function createEnquiryHandler({ getEnv, privacyPublished = false, fetchImpl, log = defaultLog, now = Date.now, rateLimit = ENQUIRY_LIMITS.rate, retryDelayMs }) {
  const shared = { log, now, allow: "GET, POST" };
  const perRecipient = createRateLimiter({ ...ENQUIRY_LIMITS.confirmation, now });
  const allRecipients = createRateLimiter({ ...ENQUIRY_LIMITS.allConfirmations, now });

  const openSettings = () => {
    const env = getEnv();
    return privacyPublished || env.VERCEL_ENV !== "production" ? readSettings(env) : null;
  };
  const send = async (operation, requestId, options) => {
    const result = await sendWithResend({ fetchImpl, retryDelayMs, ...options });
    if (!result.accepted) log("error", { requestId, operation, status: result.status, code: result.code });
    return result.accepted;
  };

  const status = createHandler({
    ...shared, operation: "GET /api/enquiry",
    run: async () => ({ body: { available: openSettings() !== null }, cacheControl: "no-store" }),
  });
  const submit = createHandler({
    ...shared, operation: "POST /api/enquiry", method: "POST", limiter: createRateLimiter({ ...rateLimit, now }),
    run: async (req, requestId) => {
      if (fromAnotherSite(req)) throw invalid();
      const settings = openSettings();
      if (!settings) throw new LodgifyError("ENQUIRY_UNAVAILABLE");

      const body = await readJson(req);
      if (!body || typeof body !== "object" || !Object.hasOwn(ENQUIRY_FORMS, body.kind) || !UUID.test(body.submissionId)) throw invalid();
      // People never see this field, so only an automatic form filler uses it.
      if (body.website) throw invalid();
      const { kind, submissionId } = body;
      const { values, errors } = checkEnquiry(kind, body.fields);
      if (Object.keys(errors).length > 0) throw invalid({ fields: errors });

      const accepted = await send("email to company", requestId, {
        settings, key: `hhh-enquiry/${submissionId}`,
        email: businessEmail({ kind, values, settings, submittedAt: readSubmittedAt(body.submittedAt, now()) }),
      });
      if (!accepted) throw new LodgifyError("ENQUIRY_NOT_SENT");

      const allowed = perRecipient(values.email.toLowerCase()) === 0 && allRecipients("all") === 0;
      const confirmation = allowed && await send("email to visitor", requestId, {
        settings, key: `hhh-confirmation/${submissionId}`, email: visitorEmail({ kind, values, settings, phone: PHONE }),
      });
      return { body: { accepted: true, confirmation }, cacheControl: "no-store" };
    },
  });
  return (req, res) => (req.method === "POST" ? submit : status)(req, res);
}
