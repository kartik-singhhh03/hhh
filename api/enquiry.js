import { createHomeFinder } from "../lib/enquiry/findHome.mjs";
import { createEnquiryHandler } from "../lib/enquiry/handler.mjs";
import { isPublished, PRIVACY_POLICY } from "../src/content/legalPages.js";

export default createEnquiryHandler({ privacyPublished: isPublished(PRIVACY_POLICY), getEnv: () => process.env, findHome: createHomeFinder({ getApiKey: () => process.env.LODGIFY_API_KEY }) });
