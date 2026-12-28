import { PARTIAL_RESULT_TTL_SECONDS, RATE_LIMITS } from "../config/system.mjs";
import { createLodgifyClient } from "./client.mjs";
import { LodgifyError } from "./errors.mjs";
import { createHandler, sharedCacheFor } from "./http.mjs";
import { log as defaultLog } from "./logger.mjs";
import { createPropertyService } from "./propertyService.mjs";
import { createRateLimiter } from "./rateLimiter.mjs";

/*
 * The CDN may keep a result only for the time its data has left, so a price is
 * never older than its 5 minutes in total. stale-while-revalidate is left out on
 * purpose: it would serve expired prices.
 */
function cacheControl({ expiresAt, partial, stale }, now) {
  const secondsLeft = Math.max(0, Math.floor((expiresAt - now) / 1000));
  let ttl = partial ? Math.min(secondsLeft, PARTIAL_RESULT_TTL_SECONDS) : secondsLeft;
  if (stale) ttl = PARTIAL_RESULT_TTL_SECONDS; // holds no prices; eases load in an outage
  return sharedCacheFor(ttl);
}

const answer = (result, body, now) => ({
  cacheControl: cacheControl(result, now),
  body: { ...body, ...metadata(result) },
});

const metadata = (result) => ({
  partial: result.partial,
  stale: result.stale,
  fetchedAt: new Date(result.fetchedAt).toISOString(),
  expiresAt: new Date(result.expiresAt).toISOString(),
});

/** Reads the ID from Vercel's parsed query, or from the path in development. */
function readPropertyId(req) {
  const raw = req.query?.id ?? /^\/api\/properties\/([^/?#]*)\/?(?:[?#]|$)/.exec(req.url ?? "")?.[1];
  if (typeof raw !== "string" || !/^[1-9]\d{0,14}$/.test(raw)) throw new LodgifyError("INVALID_PROPERTY_ID");
  return Number(raw);
}

/**
 * Both property endpoints, for Vercel and the Vite dev server. The service is
 * created once, so its cache survives between warm requests.
 */
export function createPropertyHandlers({ getApiKey, service, log = defaultLog, now = Date.now, limit = RATE_LIMITS.properties }) {
  const limiter = createRateLimiter({ ...limit, now });
  let shared = service ?? null;
  const getService = () => (shared ??= createPropertyService({ client: createLodgifyClient({ apiKey: getApiKey() }) }));

  return {
    /** GET /api/properties */
    list: createHandler({
      operation: "GET /api/properties", log, now, limiter,
      run: async (_req, requestId) => {
        const result = await getService().listPublicProperties({ requestId });
        return answer(result, { properties: result.properties }, now());
      },
    }),
    /** GET /api/properties/:id */
    detail: createHandler({
      operation: "GET /api/properties/:id", log, now, limiter,
      run: async (req, requestId) => {
        const result = await getService().getPublicProperty(readPropertyId(req), { requestId });
        return answer(result, { property: result.property }, now());
      },
    }),
  };
}
