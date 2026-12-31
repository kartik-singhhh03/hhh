import { readSettings } from "../enquiry/sendWithResend.mjs";

const PRIVATE_NAMES = ["LODGIFY_API_KEY", "RESEND_API_KEY", "ENQUIRY_TO", "ENQUIRY_FROM"];
const ENQUIRY_NEEDS = ["RESEND_API_KEY", "ENQUIRY_FROM"]; // ENQUIRY_TO is optional
const isSet = (value) => typeof value === "string" && value.trim() !== "";

/**
 * Says what the server settings allow and what is wrong with them. It names the
 * settings only: a value never appears in the answer.
 *
 * @returns {{ booking: boolean, enquiries: boolean, problems: string[] }}
 */
export function checkEnv(env) {
  const problems = [];
  if (!isSet(env.LODGIFY_API_KEY)) problems.push("LODGIFY_API_KEY is missing: no homes, prices or availability can be shown.");
  else if (/\s/.test(env.LODGIFY_API_KEY.trim())) problems.push("LODGIFY_API_KEY contains a space or line break.");

  const missing = ENQUIRY_NEEDS.filter((name) => !isSet(env[name]));
  const enquiries = readSettings(env) !== null;
  if (missing.length > 0 && (missing.length < ENQUIRY_NEEDS.length || isSet(env.ENQUIRY_TO))) problems.push(`Enquiry forms stay off, because these are missing: ${missing.join(", ")}.`);
  else if (missing.length === 0 && !enquiries) problems.push("Enquiry forms stay off: RESEND_API_KEY, ENQUIRY_TO or ENQUIRY_FROM is not written correctly.");

  // Vite puts every VITE_ value into the browser code.
  for (const name of Object.keys(env)) {
    if (name.startsWith("VITE_") && PRIVATE_NAMES.some((secret) => name.includes(secret))) problems.push(`${name} would be public. Remove it and use the name without VITE_.`);
  }
  return { booking: isSet(env.LODGIFY_API_KEY), enquiries, problems };
}
