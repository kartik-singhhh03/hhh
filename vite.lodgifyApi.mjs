import { loadEnv } from "vite";
import { createPropertyHandlers } from "./lib/lodgify/propertiesHandler.mjs";
import { createHomeFinder } from "./lib/enquiry/findHome.mjs";
import { createEnquiryHandler } from "./lib/enquiry/handler.mjs";
import { isPublished, PRIVACY_POLICY } from "./src/content/legalPages.js";
import { createBookingHandlers } from "./lib/lodgify/bookingHandlers.mjs";

/** Serves the property, booking and enquiry API in development with the same code as production. */
export function lodgifyApiMiddleware() {
  return {
    name: "hhh-lodgify-api",
    configureServer(server) {
      const getApiKey = () =>
        loadEnv(server.config.mode, process.cwd(), "").LODGIFY_API_KEY || process.env.LODGIFY_API_KEY;
      const handlers = createPropertyHandlers({ getApiKey });
      const booking = createBookingHandlers({ getApiKey });
      const fixed = {
        "/api/properties": handlers.list, "/api/availability": booking.availability,
        "/api/quote": booking.quote, "/api/checkout": booking.checkout, "/api/search": booking.search,
        "/api/enquiry": createEnquiryHandler({ findHome: createHomeFinder({ getApiKey }), privacyPublished: isPublished(PRIVACY_POLICY), getEnv: () => ({ ...process.env, ...loadEnv(server.config.mode, process.cwd(), "") }) }),
      };
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split("?")[0] ?? "";
        const handler = fixed[path] ?? (/^\/api\/properties\/[^/]+\/?$/.test(path) ? handlers.detail : null);
        if (handler) handler(req, res).catch(next);
        else next();
      });
    },
  };
}
