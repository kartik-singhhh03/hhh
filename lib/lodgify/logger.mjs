/** Only these fields can ever be logged. Everything else is dropped. */
const ALLOWED_FIELDS = ["requestId", "operation", "propertyId", "status", "durationMs", "code"];

export function safeLogEntry(fields) {
  const entry = {};
  for (const key of ALLOWED_FIELDS) {
    const value = fields[key];
    if (typeof value === "number" || typeof value === "string") entry[key] = value;
  }
  return entry;
}

/** @param {"info" | "warn" | "error"} level */
export function log(level, fields) {
  console[level](JSON.stringify({ level, ...safeLogEntry(fields) }));
}
