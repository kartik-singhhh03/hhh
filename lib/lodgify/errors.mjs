/** Safe, fixed messages. Upstream text is never passed on. */
const DEFINITIONS = Object.freeze({
  LODGIFY_CONFIGURATION_ERROR: { status: 503, retryable: false, message: "Property information is temporarily unavailable." },
  LODGIFY_AUTH_ERROR: { status: 502, retryable: false, message: "Property information is temporarily unavailable." },
  LODGIFY_TIMEOUT: { status: 504, retryable: true, message: "The property service took too long to respond." },
  LODGIFY_UNAVAILABLE: { status: 503, retryable: true, message: "The property service is temporarily unavailable." },
  LODGIFY_INVALID_DATA: { status: 502, retryable: false, message: "The property service returned an unexpected response." },
  INVALID_PROPERTY_ID: { status: 400, retryable: false, message: "The property ID is not valid." },
  PROPERTY_NOT_FOUND: { status: 404, retryable: false, message: "This property could not be found." },
  INVALID_STAY_DATES: { status: 400, retryable: false, message: "The arrival and departure dates are not valid." },
  ARRIVAL_IN_PAST: { status: 400, retryable: false, message: "The arrival date is in the past." },
  INVALID_GUEST_COUNT: { status: 400, retryable: false, message: "The number of guests is not valid." },
  TOO_MANY_GUESTS: { status: 422, retryable: false, message: "This property cannot host that many guests." },
  OUTSIDE_BOOKING_WINDOW: { status: 422, retryable: false, message: "These dates are too far ahead to be priced." },
  DATES_UNAVAILABLE: { status: 422, retryable: false, message: "These dates are not available." },
  MINIMUM_STAY_NOT_MET: { status: 422, retryable: false, message: "The stay is shorter than the minimum for these dates." },
  MAXIMUM_STAY_EXCEEDED: { status: 422, retryable: false, message: "The stay is longer than the maximum for these dates." },
  CHECK_IN_NOT_ALLOWED: { status: 422, retryable: false, message: "A stay cannot start on this date." },
  QUOTE_REFUSED: { status: 422, retryable: false, message: "This stay cannot be priced online." },
  INVALID_DATE_RANGE: { status: 400, retryable: false, message: "The date range is not valid." },
  RATE_LIMITED: { status: 429, retryable: true, message: "Too many requests. Please wait a moment." },
  INVALID_ENQUIRY: { status: 400, retryable: false, message: "Please check your enquiry." },
  ENQUIRY_UNAVAILABLE: { status: 503, retryable: false, message: "Enquiries cannot be sent at the moment." },
  ENQUIRY_NOT_SENT: { status: 502, retryable: true, message: "The enquiry was not sent." },
  INVALID_AVAILABILITY_DATA: { status: 502, retryable: false, message: "Availability could not be confirmed." },
  INVALID_QUOTE_DATA: { status: 502, retryable: false, message: "The price could not be confirmed." },
  UNSUPPORTED_CURRENCY: { status: 502, retryable: false, message: "The price could not be confirmed in AED." },
  INVALID_PROPERTY_DATA: { status: 502, retryable: false, message: "Property information is incomplete." },
});

export const ERROR_CODES = Object.freeze(Object.keys(DEFINITIONS));

export class LodgifyError extends Error {
  /**
   * @param {string} code One of ERROR_CODES.
   * @param {{ upstreamStatus?: number, propertyId?: number, details?: { minimumNights?: number, maximumNights?: number, fields?: object } }} [context]
   *   Only `details` is public. It must hold our own numbers and codes, never upstream or visitor text.
   */
  constructor(code, context = {}) {
    const definition = DEFINITIONS[code];
    if (!definition) throw new TypeError("Unknown error code");
    super(definition.message);
    this.name = "LodgifyError";
    this.code = code;
    this.httpStatus = definition.status;
    this.retryable = definition.retryable;
    this.upstreamStatus = context.upstreamStatus ?? null;
    this.propertyId = context.propertyId ?? null;
    this.details = context.details ?? null;
  }
}

/** Turns anything thrown into a public response without leaking its details. */
export function toPublicError(error, requestId) {
  const safe = error instanceof LodgifyError ? error : new LodgifyError("LODGIFY_UNAVAILABLE");
  return {
    status: safe.httpStatus,
    body: {
      error: { code: safe.code, message: safe.message, retryable: safe.retryable, ...(safe.details && { details: safe.details }) },
      requestId,
    },
  };
}
