import { randomUUID } from "node:crypto";
import { LodgifyError, toPublicError } from "./errors.mjs";
import { visitorAddress } from "./rateLimiter.mjs";

function send(res, status, body, cacheControl) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", cacheControl);
  res.setHeader("X-Request-Id", body.requestId);
  res.end(JSON.stringify(body));
}

/** Lets only the CDN keep an answer, and only for the time its data has left. */
export const sharedCacheFor = (seconds) => (seconds > 0 ? `public, max-age=0, s-maxage=${seconds}` : "no-store");

/**
 * Shared shell of every endpoint: one method (GET unless stated), a request ID, an optional rate limit, safe errors that are
 * never cached, and one log line.
 *
 * @param {{ run: (req: object, requestId: string) => Promise<{ body: object, cacheControl: string }>, limiter?: (address: string) => number }} options
 */
export function createHandler({ operation, run, log, now, limiter, method = "GET", allow = method }) {
  return async function handler(req, res) {
    const requestId = randomUUID();
    if (req.method !== method) {
      res.setHeader("Allow", allow);
      send(res, 405, { error: { code: "METHOD_NOT_ALLOWED", message: "Method not allowed.", retryable: false }, requestId }, "no-store");
      return;
    }
    const started = now();
    try {
      const waitSeconds = limiter?.(visitorAddress(req)) ?? 0;
      if (waitSeconds > 0) {
        res.setHeader("Retry-After", String(waitSeconds));
        throw new LodgifyError("RATE_LIMITED");
      }
      const { body, cacheControl } = await run(req, requestId);
      send(res, 200, { ...body, requestId }, cacheControl);
      log("info", { requestId, operation, status: 200, durationMs: now() - started });
    } catch (error) {
      const { status, body } = toPublicError(error, requestId);
      send(res, status, body, "no-store");
      log(status < 500 ? "info" : "error", { requestId, operation, status, durationMs: now() - started, code: body.error.code });
    }
  };
}
