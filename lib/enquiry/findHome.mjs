import { PROPERTY_CONTENT } from "../../src/content/propertyContent.js";
import { shortName } from "../../src/lib/propertyDisplay.js";
import { createLodgifyClient } from "../lodgify/client.mjs";
import { createPropertyService } from "../lodgify/propertyService.mjs";

/**
 * Looks up a chosen home in Lodgify's current list. The name in the email is
 * Lodgify's own, never the one that the browser sent. The service is created
 * once, so its cache survives between warm requests.
 *
 * @returns {(id: number, options: { requestId?: string }) => Promise<{ title: string, area: string | null }>}
 */
export function createHomeFinder({ getApiKey, service }) {
  let shared = service ?? null;
  return async (id, options) => {
    shared ??= createPropertyService({ client: createLodgifyClient({ apiKey: getApiKey() }) });
    const { name, city } = await shared.getListing(id, options);
    const content = PROPERTY_CONTENT[id];
    return { title: content?.lodgifyName === name ? content.title : shortName(name), area: city };
  };
}
