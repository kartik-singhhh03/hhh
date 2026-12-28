/**
 * Limits how often one visitor may call an endpoint.
 *
 * It counts in the memory of one server instance. Vercel can run several at
 * once and stop them at any time, so this slows down simple abuse but is NOT a
 * guaranteed limit across the site. That needs a rule in front of the functions,
 * such as Vercel's firewall.
 */
export function createRateLimiter({ limit, windowMs, now = Date.now, maxVisitors = 5000 }) {
  const visitors = new Map(); // address → { count, resetAt }

  /** @returns {number} Seconds to wait, or 0 when the call is allowed. */
  return function check(address) {
    const time = now();
    let visitor = visitors.get(address);
    if (!visitor || visitor.resetAt <= time) {
      visitors.delete(address); // moves it to the end, so the oldest is dropped first
      if (visitors.size >= maxVisitors) visitors.delete(visitors.keys().next().value);
      visitor = { count: 0, resetAt: time + windowMs };
      visitors.set(address, visitor);
    }
    visitor.count += 1;
    return visitor.count > limit ? Math.max(1, Math.ceil((visitor.resetAt - time) / 1000)) : 0;
  };
}

/**
 * Vercel writes `x-real-ip` itself, so a visitor cannot fake it there. The
 * address is only counted in memory. It is never logged or stored.
 */
export function visitorAddress(req) {
  const header = req.headers?.["x-real-ip"];
  return (typeof header === "string" && header) || req.socket?.remoteAddress || "unknown";
}
