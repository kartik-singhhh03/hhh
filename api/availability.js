import { createBookingHandlers } from "../lib/lodgify/bookingHandlers.mjs";

export default createBookingHandlers({ getApiKey: () => process.env.LODGIFY_API_KEY }).availability;
