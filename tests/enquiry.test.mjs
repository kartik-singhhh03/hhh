import { Readable } from "node:stream";
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { PRIVACY_POLICY } from "../src/content/legalPages.js";
import { createEnquiryHandler } from "../lib/enquiry/handler.mjs";
import { businessEmail, visitorEmail } from "../lib/enquiry/emails.mjs";
import { readSettings } from "../lib/enquiry/sendWithResend.mjs";
import { checkEnquiry, ENQUIRY_FORMS } from "../lib/shared/enquiry.mjs";
import { json } from "./fixtures/lodgify.mjs";

const ENV = { RESEND_API_KEY: "re_TESTONLY_12345", ENQUIRY_TO: "team@company.example", ENQUIRY_FROM: "website@company.example" };
const ID = "3f2b8c1e-5a44-4c1b-9f0e-0a1b2c3d4e5f";
const CONTACT = { name: "Test Person", email: "guest@visitor.example", topic: "General Enquiry", message: "Private words" };
const OWNER = { name: "Test Owner", email: "owner@visitor.example" };

function setup({ env = ENV, answer = async () => json({ id: "msg_1" }), now } = {}) {
  const fetchImpl = vi.fn(answer);
  const log = vi.fn();
  const handler = createEnquiryHandler({ getEnv: () => env, fetchImpl, log, retryDelayMs: 0, ...(now && { now }) });
  const call = async (method, body, headers = {}) => {
    const res = { headers: {}, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(text) { this.text = text ?? ""; } };
    await handler({ method, url: "/api/enquiry", headers: { "content-type": "application/json", "x-real-ip": "203.0.113.7", ...headers }, body }, res);
    return { status: res.statusCode, headers: res.headers, text: res.text, body: res.text ? JSON.parse(res.text) : null };
  };
  const post = (fields = CONTACT, more = {}, headers) => call("POST", { kind: "contact", submissionId: ID, website: "", fields, ...more }, headers);
  const emails = () => fetchImpl.mock.calls.map(([, init]) => ({ ...JSON.parse(init.body), key: init.headers["Idempotency-Key"] }));
  return { fetchImpl, log, handler, call, post, emails, sent: () => emails()[0], toCompany: () => emails().filter(({ to }) => to[0] === ENV.ENQUIRY_TO) };
}

describe("checking an enquiry", () => {
  it("accepts complete forms and needs only name and email from an owner", () => {
    expect(checkEnquiry("contact", CONTACT)).toEqual({ values: CONTACT, errors: {} });
    expect(checkEnquiry("owner", OWNER)).toEqual({ values: OWNER, errors: {} });
  });
  it("names every missing field", () => {
    expect(checkEnquiry("contact", {}).errors).toEqual({ name: "required", email: "required", topic: "required", message: "required" });
    expect(checkEnquiry("contact", { ...CONTACT, name: " \n\t " }).errors).toEqual({ name: "required" });
    expect(checkEnquiry("owner", null).errors).toEqual({ name: "required", email: "required" });
  });
  it.each(["plain", "a@b", "a b@c.de", "a@b.de,c@d.ef", "A <a@b.de>", "a@@b.de"])("refuses the email address %s", (email) => {
    expect(checkEnquiry("owner", { ...OWNER, email }).errors).toEqual({ email: "invalid" });
  });
  it.each([["phone", "call me"], ["propertyType", "Castle"], ["services", ["Free money"]], ["services", "Property Setup"], ["name", { a: 1 }], ["bedrooms", 2]])("refuses %s = %j", (name, value) => {
    expect(checkEnquiry("owner", { ...OWNER, [name]: value }).errors).toEqual({ [name]: "invalid" });
  });
  it("enforces every length limit", () => {
    for (const kind of Object.keys(ENQUIRY_FORMS)) {
      for (const field of ENQUIRY_FORMS[kind].filter(({ max }) => max)) {
        expect(checkEnquiry(kind, { ...CONTACT, [field.name]: "1".repeat(field.max + 1) }).errors[field.name], field.name).toBe("too_long");
      }
    }
  });
  it("drops unknown fields and control characters, and keeps line breaks only in a message", () => {
    const { values } = checkEnquiry("contact", { ...CONTACT, name: "A\r\nBcc: x\u0000", message: "one\r\ntwo\u0007", to: "x@y.zz" });
    expect(values).toMatchObject({ name: "A Bcc: x", message: "one\ntwo" });
    expect(values).not.toHaveProperty("to");
  });
});

describe("the privacy policy gate", () => {
  const PRODUCTION = { ...ENV, VERCEL_ENV: "production" };
  const status = async (env, privacyPublished) => {
    const { handler, fetchImpl } = setup({ env });
    const guarded = privacyPublished === undefined ? handler : createEnquiryHandler({ getEnv: () => env, fetchImpl, log: vi.fn(), privacyPublished });
    const call = async (method, body) => {
      const res = { setHeader() {}, end(text) { this.text = text; } };
      await guarded({ method, url: "/api/enquiry", headers: { "content-type": "application/json" }, body }, res);
      return [res.statusCode, JSON.parse(res.text)];
    };
    const [, { available }] = await call("GET");
    const [code, body] = await call("POST", { kind: "contact", submissionId: ID, website: "", fields: CONTACT });
    return { available, code, error: body.error?.code, emails: fetchImpl.mock.calls.length };
  };
  it("collects and sends nothing on the public website while the policy is not published", async () => {
    expect(await status(PRODUCTION)).toEqual({ available: false, code: 503, error: "ENQUIRY_UNAVAILABLE", emails: 0 });
  });
  it("opens the forms there once it is published", async () => {
    expect(await status(PRODUCTION, true)).toEqual({ available: true, code: 200, error: undefined, emails: 2 });
  });
  it.each([["a preview", { ...ENV, VERCEL_ENV: "preview" }], ["a local test", ENV]])("lets %s test the forms before that", async (_, env) => {
    expect(await status(env)).toMatchObject({ available: true, code: 200, emails: 2 });
  });
  it("is part of the deployed endpoint, and follows the published page", () => {
    expect(readFileSync("api/enquiry.js", "utf8")).toContain("privacyPublished: isPublished(PRIVACY_POLICY)");
    expect(PRIVACY_POLICY.path).toBe("/privacy-policy");
  });
});

describe("GET /api/enquiry", () => {
  it.each([
    ["everything is set", ENV, true], ["nothing is set", {}, false],
    ["no other recipient is given", { ...ENV, ENQUIRY_TO: "" }, true], ["the other recipient is misspelt", { ...ENV, ENQUIRY_TO: "team" }, false], ["the sender is missing", { ...ENV, ENQUIRY_FROM: undefined }, false],
    ["the key is a placeholder", { ...ENV, RESEND_API_KEY: "your-key" }, false], ["two recipients are given", { ...ENV, ENQUIRY_TO: "a@b.cc,d@e.ff" }, false],
    ["only the old browser setting exists", { VITE_FORMSPREE_ENDPOINT: "https://formspree.io/f/abc" }, false],
  ])("when %s", async (_name, env, available) => {
    const { call, fetchImpl } = setup({ env });
    const { status, body, headers, text } = await call("GET");
    expect([status, body.available]).toEqual([200, available]);
    expect(headers["cache-control"]).toBe("no-store");
    expect(text).not.toMatch(/re_|company\.example/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe("recipients", () => {
  const own = { ...ENV, ENQUIRY_TO: "" };
  it.each([["Booking a Stay", "reservations@holidayhomehost.ae"], ["General Enquiry", "info@holidayhomehost.ae"]])("sends \"%s\" to %s, and the visitor's reply too", async (topic, address) => {
    const { post, emails } = setup({ env: own });
    expect((await post({ ...CONTACT, topic })).status).toBe(200);
    expect(emails()[0].to).toEqual([address]);
    expect(emails()[1]).toMatchObject({ to: [CONTACT.email], reply_to: address });
  });
  it("lets a test mailbox take everything", async () => {
    const { post, emails } = setup();
    await post({ ...CONTACT, topic: "Booking a Stay" });
    expect(emails()[0].to).toEqual([ENV.ENQUIRY_TO]);
  });
});

describe("POST /api/enquiry", () => {
  it("answers success only after the email service accepted the message", async () => {
    const { post, fetchImpl, sent } = setup();
    const { status, body } = await post();
    expect([status, body.accepted]).toEqual([200, true]);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init).toMatchObject({ method: "POST", redirect: "error", headers: { Authorization: `Bearer ${ENV.RESEND_API_KEY}`, "Idempotency-Key": `hhh-enquiry/${ID}` } });
    expect(sent()).toMatchObject({ to: [ENV.ENQUIRY_TO], reply_to: CONTACT.email, subject: "Website enquiry: General Enquiry" });
    expect(sent().from).toContain(ENV.ENQUIRY_FROM);
    expect(sent().html).toContain("Private words");
  });
  it("sends an owner enquiry with its details", async () => {
    const { post, sent } = setup();
    await post({ ...OWNER, bedrooms: "2", residence: "Overseas", services: ["Property Setup", "Post-Handover Services"] }, { kind: "owner" });
    expect(sent().subject).toBe("Property owner enquiry");
    expect(sent().text).toBe("Enquiry: Property owner enquiry\nFull name: Test Owner\nEmail address: owner@visitor.example\nBedrooms: 2\nWhere are you based?: Overseas\nServices you are interested in: Property Setup, Post-Handover Services\n\nReply to this email to answer the visitor.");
  });
  it.each([
    ["an error status", async () => json({ message: "Domain not verified re_SECRET" }, 403)], ["no message ID", async () => json({})],
    ["a broken answer", async () => new Response("<html>", { status: 200 })],
  ])("never claims success after %s, and does not repeat the call", async (_name, answer) => {
    const { post, fetchImpl } = setup({ answer });
    const { status, body, text } = await post();
    expect([status, body.error.code]).toEqual([502, "ENQUIRY_NOT_SENT"]);
    expect(text).not.toMatch(/secret|domain|visitor|Private/i);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
  it.each([
    ["a network failure", async () => { throw new Error("ECONNRESET secret"); }, "EMAIL_NO_CONNECTION"], ["a fault of the service", async () => json({ name: "application_error" }, 500), "EMAIL_SERVICE_DOWN"],
    ["too many calls a second", async () => json({ name: "rate_limit_exceeded" }, 429), "EMAIL_TOO_FAST"], ["the same message in progress", async () => json({ name: "concurrent_idempotent_requests" }, 409), "EMAIL_IN_PROGRESS"],
  ])("tries once more after %s, with the same key and content, and then gives up honestly", async (_name, answer, code) => {
    const { post, fetchImpl, log } = setup({ answer });
    const { status, body, text } = await post();
    expect([status, body.error.code, body.error.retryable]).toEqual([502, "ENQUIRY_NOT_SENT", true]);
    expect(text).not.toMatch(/secret|application_error/);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const [first, second] = fetchImpl.mock.calls.map(([, init]) => [init.headers["Idempotency-Key"], init.body]);
    expect(second).toEqual(first);
    expect(log).toHaveBeenCalledWith("error", expect.objectContaining({ operation: "email to company", code }));
  });
  it("succeeds when only the first try fails", async () => {
    let calls = 0;
    const { post, toCompany } = setup({ answer: async () => (calls++ ? json({ id: "m" }) : json({}, 503)) });
    expect((await post()).body).toMatchObject({ accepted: true, confirmation: true });
    expect(toCompany()).toHaveLength(2);
  });
  it.each([
    [401, "validation_error", "EMAIL_KEY_REJECTED"], [403, "suspended_api_key", "EMAIL_KEY_REJECTED"], [403, "validation_error", "EMAIL_SENDER_NOT_VERIFIED"], [422, "missing_required_field", "EMAIL_REFUSED"],
    [400, "validation_error", "EMAIL_REFUSED"], [429, "daily_quota_exceeded", "EMAIL_QUOTA_USED_UP"], [409, "invalid_idempotent_request", "EMAIL_REUSED_ID"],
  ])("does not repeat what cannot succeed: %i %s", async (status, name, code) => {
    const { post, fetchImpl, log } = setup({ answer: async () => json({ name, message: "private reason" }, status) });
    expect((await post()).status).toBe(502);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith("error", expect.objectContaining({ status, code }));
    expect(JSON.stringify(log.mock.calls)).not.toContain("private reason");
  });
  it("says so when it is not set up", async () => {
    const { post, fetchImpl } = setup({ env: {} });
    const { status, body } = await post();
    expect([status, body.error.code]).toEqual([503, "ENQUIRY_UNAVAILABLE"]);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it("returns field names and codes, never the visitor's words", async () => {
    const { post, fetchImpl } = setup();
    const { status, body, text } = await post({ ...CONTACT, email: "oops-private" });
    expect([status, body.error.code, body.error.details]).toEqual([400, "INVALID_ENQUIRY", { fields: { email: "invalid" } }]);
    expect(text).not.toMatch(/oops-private|Private words/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it.each([
    ["the hidden field is filled", { website: "spam" }, {}], ["the kind is unknown", { kind: "admin" }, {}], ["the kind is inherited", { kind: "toString" }, {}],
    ["the submission ID is not a UUID", { submissionId: "1\r\nX: y" }, {}], ["another website sends it", {}, { "sec-fetch-site": "cross-site" }],
    ["it is not JSON", {}, { "content-type": "text/plain" }], ["it is too large", {}, { "content-length": "20001" }],
  ])("sends nothing when %s", async (_name, more, headers) => {
    const { post, fetchImpl } = setup();
    expect((await post(CONTACT, more, headers)).status).toBe(400);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it("cannot be made to call or write to another address", async () => {
    const { post, fetchImpl, sent } = setup();
    await post({ ...CONTACT, to: "x@evil.example", url: "https://evil.example" }, { to: "x@evil.example", endpoint: "https://evil.example" });
    expect(fetchImpl.mock.calls[0][0]).toBe("https://api.resend.com/emails");
    expect(JSON.stringify(sent())).not.toContain("evil");
  });
  it("reads a streamed body, and stops at the size limit", async () => {
    const { handler, fetchImpl } = setup();
    const stream = async (text) => {
      const res = { setHeader() {}, end() {} };
      await handler(Object.assign(Readable.from([Buffer.from(text)]), { method: "POST", url: "/api/enquiry", headers: { "content-type": "application/json" } }), res);
      return res.statusCode;
    };
    expect(await stream(JSON.stringify({ kind: "contact", submissionId: ID, fields: CONTACT }))).toBe(200);
    expect(await stream(JSON.stringify({ kind: "contact", submissionId: ID, fields: CONTACT, x: "y".repeat(20_001) }))).toBe(400);
    expect(await stream("{broken")).toBe(400);
    expect(fetchImpl).toHaveBeenCalledTimes(2); // one enquiry: to the company and to the visitor
  });
  it("limits one visitor to five messages in ten minutes", async () => {
    let time = 1_800_000_000_000;
    const { post, toCompany } = setup({ now: () => time });
    for (let i = 0; i < 5; i += 1) expect((await post()).status).toBe(200);
    const refused = await post();
    expect([refused.status, refused.body.error.code]).toEqual([429, "RATE_LIMITED"]);
    expect(Number(refused.headers["retry-after"])).toBeGreaterThan(0);
    expect((await post(CONTACT, {}, { "x-real-ip": "203.0.113.8" })).status).toBe(200);
    time += 10 * 60_000 + 1;
    expect((await post()).status).toBe(200);
    expect(toCompany()).toHaveLength(7);
  });
  it.each(["PUT", "DELETE", "PATCH"])("refuses %s", async (method) => {
    const { call, fetchImpl } = setup();
    const { status, headers } = await call(method, {});
    expect([status, headers.allow]).toEqual([405, "GET, POST"]);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it("logs no name, address, message or setting", async () => {
    for (const options of [{}, { env: {} }, { answer: async () => json({ message: "Private words" }, 500) }]) {
      const { post, log } = setup(options);
      await post();
      expect(log).toHaveBeenCalled();
      expect(JSON.stringify(log.mock.calls)).not.toMatch(/Test Person|visitor|Private|re_TEST|company\.example/);
    }
  });
});

describe("the visitor's confirmation", () => {
  const AT = "2026-12-28T10:00:00.000Z";
  const now = () => Date.parse(AT) + 5_000;
  const PARTNER = { name: "Test Partner", email: "p@visitor.example", company: "Example Travel", partnerType: "Travel Business", message: "Hello" };

  it.each([["contact", CONTACT, "Website enquiry"], ["owner", OWNER, "Property owner enquiry"], ["partner", PARTNER, "Partnership enquiry"]])("follows every accepted %s enquiry", async (kind, fields, name) => {
    const { post, emails } = setup({ now });
    const { body } = await post(fields, { kind, submittedAt: AT });
    expect(body).toMatchObject({ accepted: true, confirmation: true });
    const [company, visitor] = emails();
    expect(emails()).toHaveLength(2);
    expect(company).toMatchObject({ to: [ENV.ENQUIRY_TO], reply_to: fields.email, key: `hhh-enquiry/${ID}` });
    expect(company.text).toContain(`Enquiry: ${name}\nSubmitted: 28 December 2026`);
    expect(company.text).toContain("14:00 (UAE time)");
    expect(company.html).toContain(fields.name);
    expect(visitor).toMatchObject({ to: [fields.email], reply_to: ENV.ENQUIRY_TO, subject: "We have received your enquiry", key: `hhh-confirmation/${ID}` });
    expect([company, visitor].every(({ from }) => from === `Holiday Home Host <${ENV.ENQUIRY_FROM}>`)).toBe(true);
  });
  it("is not sent when the company did not get the enquiry", async () => {
    const { post, emails } = setup({ answer: async () => json({}, 403) });
    await post();
    expect(emails().map(({ to }) => to[0])).toEqual([ENV.ENQUIRY_TO]);
  });
  it("may fail without turning a delivered enquiry into a failure", async () => {
    const { post, toCompany, log } = setup({ answer: async (_url, init) => (JSON.parse(init.body).to[0] === ENV.ENQUIRY_TO ? json({ id: "m" }) : json({ name: "validation_error" }, 422)) });
    const { status, body } = await post();
    expect([status, body.accepted, body.confirmation]).toEqual([200, true, false]);
    expect(toCompany()).toHaveLength(1);
    expect(log).toHaveBeenCalledWith("error", expect.objectContaining({ operation: "email to visitor", code: "EMAIL_REFUSED" }));
  });
  it("sends identical emails when the visitor tries again, so none arrives twice", async () => {
    let time = now();
    const { post, emails } = setup({ now: () => time });
    await post(CONTACT, { submittedAt: AT });
    time += 60_000; // the first answer was lost on the way
    await post(CONTACT, { submittedAt: AT });
    const [a, b, c, d] = emails();
    expect([c, d]).toEqual([a, b]);
  });
  it.each(["yesterday", "2020-01-01T00:00:00Z", 5, "2026-12-28T10:00:00.000Z\r\nX: y"])("ignores the time %s", async (submittedAt) => {
    const { post, sent } = setup({ now });
    expect((await post(CONTACT, { submittedAt })).status).toBe(200);
    expect(sent().text).not.toContain("Submitted");
  });
  it("reaches one address at most twice an hour, while the company still gets everything", async () => {
    const { post, emails, toCompany } = setup({ now });
    const answers = [];
    for (let i = 0; i < 4; i += 1) answers.push((await post({ ...CONTACT, email: i % 2 ? "Guest@Visitor.example" : CONTACT.email }, {}, { "x-real-ip": `203.0.113.${i}` })).body.confirmation);
    expect(answers).toEqual([true, true, false, false]);
    expect(toCompany()).toHaveLength(4);
    expect(emails()).toHaveLength(6);
  });
  it("repeats nothing that was typed in, promises no time, and is no booking confirmation", () => {
    const typed = { ...CONTACT, topic: "Booking a Stay", name: "Visit evil.example", message: "Buy now", home: "Click evil.example" };
    const { text, html, subject } = visitorEmail({ kind: "contact", values: typed, phone: "+971 50 152 2647", settings: readSettings(ENV) });
    for (const part of [text, html.replace(/<[^>]+>/g, " "), subject]) expect(part).not.toMatch(/evil|Buy now|within|hours|minutes|24\/7|shortly|soon/i);
    expect(text).toContain("not a booking confirmation");
    expect(text).toContain("+971 50 152 2647");
  });
  it("gives the approved phone number", async () => {
    const { getApprovedBusinessValue, formatPhone } = await import("../src/config/business.js");
    const { post, emails } = setup();
    await post();
    expect(emails()[1].text).toContain(formatPhone(getApprovedBusinessValue("publicPhone")));
  });
});

describe("safety of the emails and the endpoint", () => {
  it("shows typed markup as text", () => {
    const { html, text } = businessEmail({ kind: "contact", values: { ...CONTACT, name: `<img src=x onerror="a()">`, message: "<b>hi</b>\n<script>x</script>" }, settings: readSettings(ENV) });
    expect(html).toContain("&lt;img src=x onerror=&quot;a()&quot;&gt;");
    expect(html).not.toMatch(/<img|<script|<b>/);
    expect(text).toContain("Message:\n<b>hi</b>");
  });
  it("loads and links nothing from outside", () => {
    for (const { html } of [businessEmail({ kind: "contact", values: CONTACT, settings: readSettings(ENV) }), visitorEmail({ kind: "contact", values: CONTACT, phone: "x", settings: readSettings(ENV) })]) {
      expect(html).not.toMatch(/<a |src=|url\(|https?:/);
    }
  });
  it.each([
    [{ origin: "https://evil.example", host: "holidayhomehost.ae" }, 400], [{ origin: "null", host: "holidayhomehost.ae" }, 400],
    [{ origin: "https://holidayhomehost.ae", host: "holidayhomehost.ae" }, 200], [{ origin: "https://holidayhomehost.ae", host: "internal", "x-forwarded-host": "holidayhomehost.ae" }, 200], [{}, 200],
  ])("answers %j with %i", async (headers, status) => {
    const { post, fetchImpl } = setup();
    expect((await post(CONTACT, {}, headers)).status).toBe(status);
    expect(fetchImpl.mock.calls.length > 0).toBe(status === 200);
  });
  it("sends no permission for other websites", async () => {
    const { call } = setup();
    expect(Object.keys((await call("GET")).headers).filter((name) => name.startsWith("access-control"))).toEqual([]);
  });
});

it("reads settings with surrounding spaces or a display name", () => {
  expect(readSettings({ ...ENV, ENQUIRY_TO: ` ${ENV.ENQUIRY_TO} `, ENQUIRY_FROM: `Anything <${ENV.ENQUIRY_FROM}>` })).toMatchObject({ to: ENV.ENQUIRY_TO, from: ENV.ENQUIRY_FROM });
});
