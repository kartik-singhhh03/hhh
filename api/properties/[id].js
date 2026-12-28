import { createPropertyHandlers } from "../../lib/lodgify/propertiesHandler.mjs";

export default createPropertyHandlers({ getApiKey: () => process.env.LODGIFY_API_KEY }).detail;
