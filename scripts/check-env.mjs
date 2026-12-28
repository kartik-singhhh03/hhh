#!/usr/bin/env node
/**
 * Checks the server settings in .env.local or the environment, without showing any
 * value and without contacting anyone: `node scripts/check-env.mjs`
 */
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import { checkEnv } from "../lib/config/checkEnv.mjs";
import { isPublished, PRIVACY_POLICY } from "../src/content/legalPages.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { booking, enquiries, problems } = checkEnv({ ...process.env, ...loadEnv("development", root, "") });

console.log(`Homes, prices and booking: ${booking ? "key is set" : "OFF"}`);
console.log(`Enquiry forms: ${enquiries ? "settings are complete" : "OFF, visitors are asked to call"}`);
if (enquiries && !isPublished(PRIVACY_POLICY)) console.log("On the public website the forms still stay off until the approved privacy policy is published.");
for (const problem of problems) console.log(`- ${problem}`);
process.exit(booking && problems.length === 0 ? 0 : 1);
