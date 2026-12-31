// @vitest-environment jsdom
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { cleanup, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App.jsx";
import { contactDays, TIME_SLOTS } from "../lib/shared/contactTime.mjs";
import { addDays } from "../lib/shared/stayDates.mjs";
import { businessConfig, getContactDetails } from "../src/config/business.js";
import { isPublished, LEGAL_PAGES } from "../src/content/legalPages.js";
import { FEE_NOTICE, OWNER_COSTS, OWNER_JOURNEY, POST_HANDOVER_GROUPS, SERVICE_AREAS } from "../src/content/ownerContent.js";
import { PropertiesProvider } from "../src/context/PropertiesProvider.jsx";
import { clearPropertyCache } from "../src/lib/propertiesApi.js";
import { json } from "./fixtures/lodgify.mjs";
import { PUBLIC_PROPERTIES } from "./fixtures/publicProperties.mjs";

configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 60_000 });

const PAGES = {
  "/property-owners": "Holiday Home Management for Property Owners",
  "/services": "Property Management Services in Ras Al Khaimah",
  "/post-handover-services": "Post-Handover Property Services",
  "/how-it-works": "From First Enquiry to Ongoing Management",
  "/commission": "Management Fees and Costs",
  "/roi-calculator": "Rental Revenue Estimator",
  "/about": "About Holiday Home Host",
  "/contact": "Contact Holiday Home Host",
  "/partnerships": "Working With Holiday Home Host",
  "/partnership-agreements": "Partnership Agreements",
  "/real-estate-agencies": "For Real Estate Agencies",
};
const SITE = [...Object.keys(PAGES), "/", "/gallery", "/guest-faq", "/booking-terms", "/security-deposit", "/explore-rak", "/special-offers"];
let post;

const HOMES = Object.values(PUBLIC_PROPERTIES);

/** `available`: whether the enquiry form is set up. `homes`: what Lodgify lists; without it, Lodgify is down. */
function serve(available = false, homes = null) {
  post = vi.fn(async () => json({ accepted: true, reference: "HHH-TEST0001" }));
  vi.stubGlobal("fetch", vi.fn(async (path, init) => {
    if (path === "/api/properties" && homes) return json({ properties: homes });
    if (path !== "/api/enquiry") return json({ error: { code: "LODGIFY_UNAVAILABLE" } }, 503);
    return init?.method === "POST" ? post(path, init) : json({ available });
  }));
}
const open = async (path) => {
  render(<MemoryRouter initialEntries={[path]}><PropertiesProvider><App /></PropertiesProvider></MemoryRouter>);
  await waitFor(() => expect(document.querySelector("h1")).toBeTruthy());
};
const main = () => document.querySelector("main") ?? document.body;
const formShown = () => waitFor(() => expect(document.querySelector("form")).toBeTruthy());
const control = (label) => within(document.querySelector("form")).getByRole("button", { name: label });
const options = () => within(screen.getByRole("listbox")).getAllByRole("option");
/** Text and lists by name. The date, the rental and the consent are used as a visitor does. */
const fill = ({ date, home, consent, ...values }) => {
  for (const [name, value] of Object.entries(values)) fireEvent.change(document.querySelector(`form [name="${name}"]`), { target: { value } });
  if (date) {
    fireEvent.click(control(/^Preferred Contact Date/));
    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    fireEvent.click(document.querySelector(".date-grid button:not(:disabled)"));
  }
  if (home) {
    fireEvent.click(control(/^Rental/));
    fireEvent.click(options().find((item) => home.test(item.textContent)));
  }
  if (consent && !document.querySelector("form [name=consent]").checked) fireEvent.click(document.querySelector("form [name=consent]"));
};
const submit = () => fireEvent.submit(document.querySelector("form"));
const PERSON = { email: "test@visitor.example", firstName: "Test", lastName: "Person", phone: "98765 43210", time: "14:30", date: true, consent: true };
const NOT_SURE = /^General Enquiry — Not sure which property/;
const VALID = { ...PERSON, home: NOT_SURE, message: "Hello" };
const field = (name) => document.querySelector(`form [name="${name}"]`);
const sentBody = (call = 0) => JSON.parse(post.mock.calls[call][1].body);
const RECEIVED = /Your enquiry has been received\. Our team will review your request\./;
const FAILED = /could not confirm that your enquiry was sent/;

beforeEach(() => {
  clearPropertyCache();
  window.scrollTo = () => {};
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
  serve();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("owner and company pages", () => {
  it.each(Object.entries(PAGES))("%s has one heading, headings in order, and named controls", async (path, heading) => {
    await open(path);
    expect(document.querySelectorAll("h1")).toHaveLength(1);
    expect(document.querySelector("h1").textContent).toBe(heading);
    const levels = [...main().querySelectorAll("h1, h2, h3, h4")].map((h) => Number(h.tagName[1]));
    levels.forEach((level, i) => expect(level - (levels[i - 1] ?? 0), `heading ${i}`).toBeLessThanOrEqual(1));
    for (const control of main().querySelectorAll("a, button")) expect(control.textContent.trim() || control.getAttribute("aria-label")).toBeTruthy();
    for (const image of main().querySelectorAll("img")) {
      expect(image.alt).toBeTruthy();
      expect(existsSync(`public${image.getAttribute("src")}`), image.src).toBe(true);
    }
  });
  it("have their own titles and descriptions", async () => {
    const seen = new Set();
    for (const path of SITE) {
      await open(path);
      await waitFor(() => expect(document.title).not.toBe(""));
      const description = document.querySelector('meta[name="description"]').content;
      expect(seen.has(document.title) || seen.has(description), path).toBe(false);
      seen.add(document.title).add(description);
      cleanup();
    }
  });
  it("describe every agreed service", async () => {
    await open("/services");
    for (const { title, items } of SERVICE_AREAS) {
      expect(screen.getByRole("heading", { level: 2, name: title })).toBeTruthy();
      for (const item of items) expect(main().textContent).toContain(item);
    }
    expect(main().textContent).toMatch(/Not every property is suitable/);
    expect(main().textContent).toMatch(/do not promise a level of income or occupancy/);
    cleanup();
    await open("/post-handover-services");
    for (const item of POST_HANDOVER_GROUPS.flatMap((group) => group.items)) expect(main().textContent).toContain(item);
    expect(main().textContent).toMatch(/licensing coordination/i);
  });
  it.each(["/property-owners", "/how-it-works", "/post-handover-services"])("%s shows the six steps without a timeline", async (path) => {
    await open(path);
    const steps = document.querySelectorAll("#owner-journey li");
    expect([...steps].map((li) => li.querySelector("h3").textContent)).toEqual(OWNER_JOURNEY.map(({ title }) => title));
    expect(steps).toHaveLength(6);
    expect(document.querySelector("#owner-journey").textContent).not.toMatch(/\d+\s*(?:days?|weeks?|hours?)/i);
  });
  it("show the legal name and only the founder's name and role", async () => {
    await open("/about");
    expect(main().textContent).toContain("Holiday Home Host FZ-LLC");
    expect(document.querySelector("#founder").textContent).toBe("Our FounderDariaFounder, Holiday Home Host");
    expect(document.querySelector("footer").textContent).toContain("Holiday Home Host FZ-LLC");
  });
});

describe("fees and estimates", () => {
  it("gives the neutral notice and every cost, and no percentage", async () => {
    await open("/commission");
    expect(main().textContent).toContain(FEE_NOTICE);
    for (const cost of OWNER_COSTS) expect(main().textContent).toContain(cost);
    expect(main().textContent).not.toMatch(/\d+\s*%/);
  });
  it("explains a figure that cannot be right, and gives no result for it", async () => {
    await open("/roi-calculator");
    const input = (name) => screen.getByLabelText(name);
    fireEvent.change(input(/nightly rate/), { target: { value: "-5" } });
    fireEvent.change(input(/Nights booked/), { target: { value: "120" } });
    fireEvent.change(input(/Management fee/), { target: { value: "10" } });
    expect(screen.getAllByRole("alert").map((item) => item.textContent)).toEqual(["Please enter zero or more.", "Please enter 100 or less."]);
    expect(input(/nightly rate/).getAttribute("aria-invalid")).toBe("true");
    expect(document.querySelector(".estimate output").textContent).not.toMatch(/AED|NaN|Infinity/);
    fireEvent.change(input(/nightly rate/), { target: { value: "300" } });
    fireEvent.change(input(/Nights booked/), { target: { value: "50" } });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(document.querySelector(".estimate output").textContent).toContain("AED 4,560");
  });
  it("starts the estimator empty and names every cost to include", async () => {
    await open("/roi-calculator");
    for (const input of document.querySelectorAll(".estimate input")) expect(input.value).toBe("");
    expect(document.querySelector("output").textContent).not.toMatch(/\d/);
    for (const cost of OWNER_COSTS) expect(main().textContent).toContain(cost);
    expect(main().textContent).toMatch(/not a forecast/);
  });
  it("keeps the original formula, with the visitor's figures only", async () => {
    await open("/roi-calculator");
    const [rate, occupancy, fee, costs] = document.querySelectorAll(".estimate input");
    const results = () => [...document.querySelectorAll("output dd")].map((dd) => dd.textContent);
    fireEvent.change(rate, { target: { value: "500" } });
    fireEvent.change(occupancy, { target: { value: "50" } });
    expect(results()).toEqual(["AED 7,600", "AED 91,200", "–", "–", "–"]);
    fireEvent.change(costs, { target: { value: "7000" } });
    expect(results()).toEqual(["AED 7,600", "AED 91,200", "–", "–", "–"]); // never a result without the fee
    fireEvent.change(fee, { target: { value: "10" } });
    expect(results()).toEqual(["AED 7,600", "AED 91,200", "AED 760", "−AED 160", "−AED 1,920"]);
    fireEvent.change(occupancy, { target: { value: "101" } });
    expect(results()).toEqual(["–", "–", "–", "–", "–"]);
  });
});

describe("claims", () => {
  const FORBIDDEN = [
    /24\s*\/\s*7|round.the.clock/i, /\d+\s*\+?\s*years|decades|founded in|since 20\d\d/i, /award|five.star|5.star/i, /satisfaction/i, /market.leading|industry.leading|world.class|high.yield/i,
    /trusted by|genuine experiences|testimonial/i, /airbnb|expedia|vrbo|booking\.com/i, /DTCM|dubai/i, /owner portal|dashboard|real.time/i,
    /fully licen[sc]ed|licen[sc]e number|we guarantee|guaranteed (?:income|returns|occupancy)/i, /outperform|passive income|maximi[sz]/i,
    /layla|khalid|nadia|sarah m|omar j|rania|thornton/i, /AED 1,?500/, /(?:15|20) ?%/, /within \w+ (?:hours|business day)|same.day/i, /notice period|6.month|by the 10th/i,
  ];
  it.each(SITE)("%s makes none that is not proven", async (path) => {
    await open(path);
    document.querySelectorAll(".accordion button").forEach((button) => fireEvent.click(button));
    const text = document.body.textContent + document.title + document.querySelector('meta[name="description"]').content;
    for (const claim of FORBIDDEN) expect(text).not.toMatch(claim);
  });
  it("makes none in the page head", () => {
    const head = readFileSync("index.html", "utf8").split("<style>")[0];
    for (const claim of FORBIDDEN) expect(head).not.toMatch(claim);
    expect(head).not.toMatch(/linkedin\.com|(?<!"info)@holidayhomehost\.ae|streetAddress/);
  });
});

describe("contact details", () => {
  it.each(SITE)("%s shows only approved ones", async (path) => {
    await open(path);
    expect(document.body.innerHTML).not.toMatch(/\b(?!info@|reservations@|aline@|fadi@)[\w.]+@holidayhomehost\.ae|wa\.me\/(?!971585018581\b)|linkedin|facebook\.com|formspree/i);
    const phones = [...document.querySelectorAll('a[href^="tel:"]')];
    expect(phones.length).toBeGreaterThan(0);
    for (const link of phones) {
      expect(["tel:+971501522647", ...(path === "/contact" ? ["tel:+971585018581"] : [])]).toContain(link.getAttribute("href"));
      expect(link.textContent).not.toMatch(/whatsapp/i);
    }
  });
  it("uses the details that the client confirmed", () => {
    expect(businessConfig.whatsappNumber).toEqual({ status: "approved", value: "971585018581" });
    expect(getContactDetails().map(({ href }) => href)).toEqual(["tel:+971501522647", "https://wa.me/971585018581", "mailto:info@holidayhomehost.ae", "mailto:reservations@holidayhomehost.ae", "https://www.instagram.com/holidayhomehost"]);
  });
  it("lists both phones, the WhatsApp chat and all four addresses on the contact page", async () => {
    await open("/contact");
    const rows = [...main().querySelectorAll(".contact-detail")].map((row) => [row.querySelector("strong").textContent, row.querySelector("a")?.getAttribute("href")]);
    expect(rows).toEqual([
      ["Location", undefined], ["Phone", "tel:+971501522647"], ["Second phone", "tel:+971585018581"], ["WhatsApp chat", "https://wa.me/971585018581"],
      ["General enquiries", "mailto:info@holidayhomehost.ae"], ["Bookings and reservations", "mailto:reservations@holidayhomehost.ae"],
      ["Email", "mailto:aline@holidayhomehost.ae"], ["Email", "mailto:fadi@holidayhomehost.ae"], ["Instagram", "https://www.instagram.com/holidayhomehost"],
    ]);
  });
  it.each([...SITE, "/no-such-page"])("%s closes with the company registration", async (path) => {
    await open(path);
    expect([...document.querySelector("footer .footer-company").children].map((el) => el.textContent)).toEqual([
      "Holiday Home Host FZ-LLC", "Licensed by Ras Al Khaimah Economic Zone (RAKEZ)", "Trade License No.: 45032334", "Ras Al Khaimah, United Arab Emirates",
    ]);
  });
  it("keeps contact details in one file", () => {
    for (const file of readdirSync("src", { recursive: true }).filter((name) => /\.jsx?$/.test(name) && !/config.business\.js$|data.featuredProperties\.js$/.test(name))) {
      expect(readFileSync(`src/${file}`, "utf8"), file).not.toMatch(/501522647|585018581|50 152 2647|58 501 8581|\w@holidayhomehost\.ae/);
    }
  });
});

describe("enquiry forms", () => {
  it.each(["/contact", "/property-owners", "/partnerships"])("%s offers a call when nothing can be delivered", async (path) => {
    await open(path);
    expect(await screen.findByText(/enquiry form is temporarily unavailable/)).toBeTruthy();
    expect(document.querySelector("form")).toBeNull();
    expect(within(main()).getAllByRole("link", { name: /\+971 50 152 2647/ }).length).toBeGreaterThan(0);
    expect(within(main()).getByRole("link", { name: "Email us" }).getAttribute("href")).toBe("mailto:info@holidayhomehost.ae");
  });
  const ALWAYS = ["Email Address", "First Name", "Last Name", "Phone Number"];
  it.each([["/contact", [...ALWAYS, "Preferred Contact Time"]], ["/property-owners", [...ALWAYS, "Preferred Contact Time"]], ["/partnerships", [...ALWAYS, "Preferred Contact Time", "Type of Business"]]])("%s labels every field and marks what is needed", async (path, required) => {
    serve(true);
    await open(path);
    await formShown();
    const fields = [...document.querySelectorAll("form .enquiry-field :is(input:not([type=checkbox], [type=hidden]), select, textarea)")];
    for (const item of fields) expect(item.labels[0].textContent).toBeTruthy();
    expect(fields.filter((item) => item.required).map((item) => item.labels[0].textContent)).toEqual(required);
    expect(control(/^Preferred Contact Date/)).toBeTruthy();
    expect([field("consent").required, field("consent").checked]).toEqual([true, false]);
    expect(document.querySelector('.enquiry-trap[aria-hidden="true"] input').tabIndex).toBe(-1);
  });
  it("asks in the agreed order", async () => {
    serve(true, HOMES);
    await open("/contact");
    await formShown();
    const names = [...document.querySelectorAll("form [name]")].map(({ name }) => name).filter((name) => name !== "website");
    expect(names).toEqual(["email", "firstName", "lastName", "phone", "date", "time", "home", "topic", "message", "consent"]);
    expect(document.querySelector("form button[type=submit]").textContent).toBe("Send Enquiry");
    expect(field("message").labels[0].textContent).toContain("How can we help you?");
    expect(field("message").placeholder).toBe("Tell us a little about your enquiry, preferred stay or any questions you have.");
    expect(document.querySelector("form").textContent).toMatch(/not a confirmed appointment or a guaranteed callback/);
  });
  it("names every missing answer, moves to the first and sends nothing", async () => {
    serve(true);
    await open("/contact");
    await formShown();
    submit();
    const problems = [...document.querySelectorAll(".enquiry-field .enquiry-error")].map((item) => item.textContent);
    expect(problems).toHaveLength(8);
    expect(problems.join()).toMatch(/email address.*first name.*last name.*phone number.*date.*time.*rental.*confirm/);
    expect(document.activeElement).toBe(field("email"));
    expect(post).not.toHaveBeenCalled();
  });
  it("explains a wrong email address and a wrong number", async () => {
    serve(true);
    await open("/contact");
    await formShown();
    fill({ ...VALID, email: "wrong", phone: "12" });
    submit();
    const error = (name) => document.getElementById(field(name).getAttribute("aria-describedby")).textContent;
    expect(field("email").getAttribute("aria-invalid")).toBe("true");
    expect(error("email")).toMatch(/valid email address/);
    expect(error("phone")).toMatch(/not valid for the chosen country/);
    expect(post).not.toHaveBeenCalled();
  });
  it("sends the number of the chosen country in the international form", async () => {
    serve(true);
    await open("/contact");
    await formShown();
    fill({ ...VALID, phone: "050 123 4567" });
    fireEvent.click(control(/^Country code/));
    const search = screen.getByRole("combobox", { name: "Search country or code" });
    fireEvent.change(search, { target: { value: "971" } });
    expect(options().map((item) => item.textContent)).toEqual(["United Arab Emirates+971"]);
    fireEvent.keyDown(search, { key: "Enter" });
    submit();
    expect(await screen.findByText(RECEIVED)).toBeTruthy();
    expect(sentBody().fields.phone).toBe("+971501234567");
  });
  it("takes the country from a pasted international number", async () => {
    serve(true);
    await open("/contact");
    await formShown();
    fireEvent.change(field("phone"), { target: { value: "+971 50 123 4567" } });
    fireEvent.blur(field("phone"));
    expect(control(/^Country code/).textContent).toContain("+971");
  });
  it("offers every home from Lodgify by name, and never shows its number", async () => {
    serve(true, [...HOMES, { ...HOMES[0], id: 4242, name: "HHH - Garden Villa" }]);
    await open("/contact");
    await formShown();
    await waitFor(() => expect(control(/^Rental/).textContent).toContain("Choose a rental"));
    fireEvent.click(control(/^Rental/));
    const offered = options().map((item) => item.textContent);
    expect(offered).toHaveLength(HOMES.length + 2);
    expect(offered[0]).toBe("General Enquiry — Not sure which property");
    expect(offered.join()).toMatch(/Garden Villa/);
    expect(document.querySelector("form").textContent).not.toMatch(/4242|848600|761286|796112/);
    fireEvent.change(screen.getByRole("combobox", { name: "Search our rentals" }), { target: { value: "garden" } });
    fireEvent.click(options()[0]);
    expect(field("home").value).toBe("4242");
  });
  it("chooses a date only from today on, with the keyboard too", async () => {
    serve(true);
    await open("/contact");
    await formShown();
    fireEvent.click(control(/^Preferred Contact Date/));
    const days = [...document.querySelectorAll(".date-grid button")];
    const { first } = contactDays();
    for (const day of days) expect(day.disabled, day.dataset.date).toBe(day.dataset.date < first);
    expect(document.activeElement.dataset.date).toBe(first);
    fireEvent.keyDown(document.activeElement, { key: "ArrowRight" });
    fireEvent.click(document.activeElement);
    expect(field("date").value).toBe(addDays(first, 1));
    fireEvent.click(control(/^Preferred Contact Date/));
    fireEvent.keyDown(document.activeElement, { key: "Escape" });
    expect(document.querySelector(".date-grid")).toBeNull();
  });
  it("offers all times in a list", async () => {
    serve(true);
    await open("/contact");
    await formShown();
    expect([...field("time").options].map((option) => option.value)).toEqual(["", "any", ...TIME_SLOTS.slice(0, -1)]);
  });
  it("counts the characters of the notes", async () => {
    serve(true);
    await open("/contact");
    await formShown();
    fill({ message: "Hello" });
    expect(document.querySelector(".enquiry-count").textContent).toBe("5 of 2,000 characters");
    expect(field("message").maxLength).toBe(2000);
  });
  it("mentions the privacy policy only once it is published, and no reCAPTCHA", async () => {
    serve(true);
    await open("/contact");
    await formShown();
    expect(document.querySelector(".enquiry-consent").textContent).toContain("may use the information I provide to respond to my enquiry");
    expect(/Privacy Policy/.test(document.querySelector("form").textContent)).toBe(isPublished(LEGAL_PAGES[0]));
    expect(document.body.textContent).not.toMatch(/captcha/i);
  });
  it("says “received” only after the server confirms it, and repeats a failed try under the same ID", async () => {
    serve(true);
    await open("/contact");
    await formShown();
    fill(VALID);
    post.mockImplementationOnce(async () => json({ error: { code: "ENQUIRY_NOT_SENT" } }, 502));
    submit();
    expect(await screen.findByText(FAILED)).toBeTruthy();
    expect(field("message").value).toBe("Hello");
    expect(document.body.textContent).not.toMatch(RECEIVED);
    submit();
    expect(await screen.findByText(RECEIVED)).toBeTruthy();
    expect(screen.getByText("HHH-TEST0001")).toBeTruthy();
    expect(post).toHaveBeenCalledTimes(2);
    expect(sentBody(1)).toEqual(sentBody(0));
    expect(sentBody()).toMatchObject({ kind: "contact", website: "", source: "/contact", fields: { email: PERSON.email, firstName: "Test", lastName: "Person", phone: "+919876543210", time: "14:30", home: "general", message: "Hello", consent: true } });
  });
  it.each([
    ["an empty success", async () => json({})], ["a page instead of data", async () => new Response("<html>", { status: 200 })], ["no connection", async () => { throw new TypeError("offline"); }],
  ])("does not claim success after %s", async (_name, answer) => {
    serve(true);
    await open("/contact");
    await formShown();
    fill(VALID);
    post.mockImplementation(answer);
    submit();
    expect(await screen.findByText(FAILED)).toBeTruthy();
  });
  it("sends the owner's choices, without a rental", async () => {
    serve(true, HOMES);
    await open("/property-owners");
    await formShown();
    expect(field("home")).toBeNull();
    fill({ ...PERSON, bedrooms: "2", residence: "Overseas" });
    fireEvent.click(screen.getByLabelText("Property Setup"));
    submit();
    expect(await screen.findByText(RECEIVED)).toBeTruthy();
    expect(sentBody()).toMatchObject({ kind: "owner", source: "/property-owners", fields: { bedrooms: "2", residence: "Overseas", services: ["Property Setup"] } });
  });
  it("sends a partner's enquiry through the same endpoint", async () => {
    serve(true);
    await open("/partnerships?partner=travel");
    await formShown();
    fill({ ...PERSON, company: "Example Travel", message: "Hello" });
    submit();
    expect(await screen.findByText(RECEIVED)).toBeTruthy();
    expect(post.mock.calls[0][0]).toBe("/api/enquiry");
    expect(sentBody()).toMatchObject({ kind: "partner", fields: { partnerType: "Travel Business", company: "Example Travel" } });
    expect(sentBody().submittedAt).toMatch(/^\d{4}-\d\d-\d\dT/);
  });
  it("mentions the confirmation email only when it was accepted, and moves to the result", async () => {
    serve(true);
    for (const confirmation of [true, false]) {
      await open("/contact");
      await formShown();
      fill(VALID);
      post.mockImplementationOnce(async () => json({ accepted: true, confirmation }));
      submit();
      const result = (await screen.findByText(RECEIVED)).closest("[role=status]");
      expect(/confirmation to your email address/.test(result.textContent)).toBe(confirmation);
      expect(result.textContent).not.toMatch(/within|hours|minutes|soon|shortly/i);
      expect(document.activeElement).toBe(result);
      cleanup();
    }
  });
  it.each([
    ["the form is switched off meanwhile", 503, { code: "ENQUIRY_UNAVAILABLE" }, /was not sent, because our enquiry form is temporarily unavailable/],
    ["there were too many messages", 429, { code: "RATE_LIMITED" }, /several enquiries in a short time/], ["the email service refuses", 502, { code: "ENQUIRY_NOT_SENT" }, FAILED],
    ["the server refuses the rental", 400, { code: "INVALID_ENQUIRY", details: { fields: { home: "invalid" } } }, /no longer listed/],
  ])("keeps everything entered when %s", async (_name, status, error, text) => {
    serve(true);
    await open("/contact");
    await formShown();
    fill(VALID);
    const before = Object.fromEntries(["email", "firstName", "lastName", "phone", "date", "time", "home", "message"].map((name) => [name, field(name).value]));
    post.mockImplementation(async () => json({ error }, status));
    submit();
    expect(await screen.findByText(text)).toBeTruthy();
    for (const [name, value] of Object.entries(before)) {
      expect(value, name).toBeTruthy();
      expect(field(name).value).toBe(value);
    }
    expect(field("consent").checked).toBe(true);
    expect(document.body.textContent).not.toMatch(RECEIVED);
  });
  it.each([
    ["/contact?topic=stay", "topic", "Booking a Stay"], ["/contact?topic=reservation", "topic", "Existing Reservation"], ["/contact?topic=offers", "topic", "Special Offers and Longer Stays"],
    ["/contact?topic=general", "home", "general"], ["/contact?topic=stay&home=848600", "home", "848600"], ["/contact?home=1", "home", ""],
    ["/contact?topic=%3Cb%3E&home=1", "topic", ""], ["/contact?topic=toString", "topic", ""], ["/partnerships?partner=agency", "partnerType", "Real Estate Agency"],
  ])("%s starts with the right choice", async (path, name, value) => {
    serve(true, HOMES);
    await open(path);
    await formShown();
    await waitFor(() => expect(field(name).value).toBe(value));
  });
  it("leads from the homepage, an offer and the FAQ to the right form", async () => {
    for (const [path, name, href] of [["/", "send us an enquiry", "/contact#enquiry"], ["/special-offers", "Ask about a longer stay", "/contact?topic=offers#enquiry"], ["/contact", "I already have a reservation", "/contact?topic=reservation#enquiry"]]) {
      await open(path);
      expect((await screen.findByRole("link", { name })).getAttribute("href")).toBe(href);
      cleanup();
    }
  });
  it("starts with the service that the owner was reading about", async () => {
    serve(true);
    await open("/post-handover-services");
    fireEvent.click(within(main()).getAllByRole("link", { name: "Discuss Your Property" })[0]);
    await formShown();
    expect(screen.getByLabelText("Post-Handover Services").checked).toBe(true);
    expect(screen.getByLabelText("Property Setup").checked).toBe(false);
  });
  it("has no form that bypasses the central endpoint", () => {
    const files = readdirSync("src", { recursive: true }).filter((file) => /\.jsx?$/.test(file) && !/ContactForm\.jsx$/.test(file)).map((file) => `src/${file}`.replaceAll("\\", "/"));
    const withForm = files.filter((file) => /<form/.test(readFileSync(file, "utf8")));
    expect(withForm.sort()).toEqual(["src/components/EnquiryForm.jsx", "src/components/SearchForm.jsx", "src/components/StayQuote.jsx"]);
    for (const file of files) expect(readFileSync(file, "utf8"), file).not.toMatch(/formspree|api\.resend\.com|mailto:[a-z]/i);
  });
  it("sends one message when the button is pressed twice", async () => {
    serve(true);
    await open("/contact");
    await formShown();
    fill(VALID);
    submit();
    submit();
    expect(await screen.findByText(RECEIVED)).toBeTruthy();
    expect(post).toHaveBeenCalledTimes(1);
  });
});

describe("legal pages", () => {
  it.each(LEGAL_PAGES.map(({ path }) => path))("%s stays hidden until its text is approved", async (path) => {
    await open(path);
    expect(document.querySelector("h1").textContent).toMatch(/couldn’t find this page/i);
    expect(document.body.textContent).not.toMatch(/todo|pending|coming soon|placeholder/i);
    expect(document.querySelector(`a[href="${path}"]`)).toBeNull();
  });
  it("have no text yet", () => expect(LEGAL_PAGES.some(isPublished)).toBe(false));
});

describe("navigation", () => {
  it("has a For Owners menu that leads to every owner page and closes the properties menu", async () => {
    await open("/about");
    const nav = within(document.querySelector("nav"));
    const guests = nav.getByRole("button", { name: "Our Properties" });
    const owners = nav.getByRole("button", { name: "For Owners" });
    fireEvent.click(guests);
    fireEvent.click(owners);
    expect([guests, owners].map((button) => button.getAttribute("aria-expanded"))).toEqual(["false", "true"]);
    const links = [...document.getElementById(owners.getAttribute("aria-controls")).querySelectorAll("a")];
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["/property-owners", "/commission", "/services", "/how-it-works", "/roi-calculator", "/post-handover-services"]);
    fireEvent.click(links[5]);
    await waitFor(() => expect(document.querySelector("h1").textContent).toBe(PAGES["/post-handover-services"]));
    expect(owners.getAttribute("aria-expanded")).toBe("false");
  });
  it("has no link to a missing section, on any page", async () => {
    const targets = new Map();
    for (const path of SITE) {
      await open(path);
      for (const a of document.querySelectorAll("a[href]")) {
        const href = a.getAttribute("href");
        expect(href, `${path}: ${a.textContent}`).not.toBe("#");
        const [page, id] = href.split("#");
        if (id && !href.startsWith("http")) targets.set(`${page || path}#${id}`, path);
      }
      cleanup();
    }
    expect(targets.size).toBeGreaterThan(3);
    for (const [target, from] of targets) {
      const [page, id] = target.split("#");
      await open(page);
      expect(document.getElementById(id), `${target}, linked from ${from}`).toBeTruthy();
      cleanup();
    }
  });
});

it("keeps unverified files and unsafe HTML out of every page", () => {
  const files = readdirSync("src", { recursive: true }).filter((file) => /\.jsx?$/.test(file)).map((file) => `src/${file}`);
  for (const file of files) {
    const code = readFileSync(file, "utf8");
    expect(code, file).not.toMatch(/import .*(?:\/Reviews|\/ContactForm)["']/);
    expect(code, file).not.toMatch(/RESEND_API_KEY|ENQUIRY_TO|ENQUIRY_FROM/);
    if (/src\/pages\//.test(file)) expect(code, file).not.toContain("dangerouslySetInnerHTML");
  }
});
