// @vitest-environment jsdom
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { cleanup, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App.jsx";
import { businessConfig, getContactDetails } from "../src/config/business.js";
import { isPublished, LEGAL_PAGES } from "../src/content/legalPages.js";
import { FEE_NOTICE, OWNER_COSTS, OWNER_JOURNEY, POST_HANDOVER_GROUPS, SERVICE_AREAS } from "../src/content/ownerContent.js";
import { PropertiesProvider } from "../src/context/PropertiesProvider.jsx";
import { clearPropertyCache } from "../src/lib/propertiesApi.js";
import { json } from "./fixtures/lodgify.mjs";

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

/** `available`: whether the enquiry form is set up. Lodgify is not needed here. */
function serve(available = false) {
  post = vi.fn(async () => json({ accepted: true }));
  vi.stubGlobal("fetch", vi.fn(async (path, init) => {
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
const fill = (values) => {
  for (const [name, value] of Object.entries(values)) fireEvent.change(document.querySelector(`form [name="${name}"]`), { target: { value } });
};
const submit = () => fireEvent.submit(document.querySelector("form"));
const VALID = { name: "Test Person", email: "test@visitor.example", topic: "General Enquiry", message: "Hello" };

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
  it.each([["/contact", ["Full name", "Email address", "Enquiry type", "Message"]], ["/property-owners", ["Full name", "Email address"]], ["/partnerships", ["Full name", "Email address", "Type of business", "How would you like to work together?"]]])("%s labels every field and requires only what is needed", async (path, required) => {
    serve(true);
    await open(path);
    await formShown();
    const fields = [...document.querySelectorAll("form .enquiry-field :is(input:not([type=checkbox]), select, textarea)")];
    for (const field of fields) expect(field.labels[0].textContent).toBeTruthy();
    expect(fields.filter((field) => field.required).map((field) => field.labels[0].textContent)).toEqual(required);
    expect(document.querySelector('.enquiry-trap[aria-hidden="true"] input').tabIndex).toBe(-1);
  });
  it("marks mistakes, moves to the first one and sends nothing", async () => {
    serve(true);
    await open("/contact");
    await formShown();
    fill({ name: "Test", email: "wrong" });
    submit();
    const email = document.querySelector('form [name="email"]');
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById(email.getAttribute("aria-describedby")).textContent).toBe("Please enter a valid email address.");
    expect(document.activeElement).toBe(email);
    expect(post).not.toHaveBeenCalled();
  });
  it("says “sent” only after the server confirms it, and repeats a failed try under the same ID", async () => {
    serve(true);
    await open("/contact");
    await formShown();
    fill(VALID);
    post.mockImplementationOnce(async () => json({ error: { code: "ENQUIRY_NOT_SENT" } }, 502));
    submit();
    expect(await screen.findByText(/could not confirm that your message was sent/)).toBeTruthy();
    expect(document.querySelector('form [name="message"]').value).toBe("Hello");
    expect(document.body.textContent).not.toMatch(/has been sent/);
    submit();
    expect(await screen.findByText(/Your message has been sent/)).toBeTruthy();
    const bodies = post.mock.calls.map(([, init]) => JSON.parse(init.body));
    expect(bodies).toHaveLength(2);
    expect(bodies[1]).toEqual(bodies[0]);
    expect(bodies[0]).toMatchObject({ kind: "contact", website: "", fields: VALID });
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
    expect(await screen.findByText(/could not confirm/)).toBeTruthy();
  });
  it("sends the owner's choices", async () => {
    serve(true);
    await open("/property-owners");
    await formShown();
    fill({ name: "Test Owner", email: "o@visitor.example", bedrooms: "2", residence: "Overseas" });
    fireEvent.click(screen.getByLabelText("Property Setup"));
    submit();
    expect(await screen.findByText(/Your message has been sent/)).toBeTruthy();
    expect(JSON.parse(post.mock.calls[0][1].body)).toMatchObject({ kind: "owner", fields: { bedrooms: "2", residence: "Overseas", services: ["Property Setup"] } });
  });
  it("sends a partner's enquiry through the same endpoint", async () => {
    serve(true);
    await open("/partnerships?partner=travel");
    await formShown();
    fill({ name: "Test", email: "p@visitor.example", company: "Example Travel", message: "Hello" });
    submit();
    expect(await screen.findByText(/Your message has been sent/)).toBeTruthy();
    const [path, init] = post.mock.calls[0];
    expect(path).toBe("/api/enquiry");
    expect(JSON.parse(init.body)).toMatchObject({ kind: "partner", fields: { partnerType: "Travel Business", company: "Example Travel" } });
    expect(JSON.parse(init.body).submittedAt).toMatch(/^\d{4}-\d\d-\d\dT/);
  });
  it("mentions the confirmation email only when it was accepted, and moves to the result", async () => {
    serve(true);
    for (const confirmation of [true, false]) {
      await open("/contact");
      await formShown();
      fill(VALID);
      post.mockImplementationOnce(async () => json({ accepted: true, confirmation }));
      submit();
      const result = (await screen.findByText(/Your message has been sent/)).closest("[role=status]");
      expect(/confirmation to that address/.test(result.textContent)).toBe(confirmation);
      expect(document.activeElement).toBe(result);
      cleanup();
    }
  });
  it.each([
    ["the form is switched off meanwhile", 503, "ENQUIRY_UNAVAILABLE", /was not sent, because our enquiry form is temporarily unavailable/],
    ["there were too many messages", 429, "RATE_LIMITED", /several messages in a short time/], ["the email service refuses", 502, "ENQUIRY_NOT_SENT", /could not confirm/],
  ])("keeps everything typed when %s", async (_name, status, code, text) => {
    serve(true);
    await open("/contact");
    await formShown();
    fill(VALID);
    post.mockImplementation(async () => json({ error: { code } }, status));
    submit();
    expect(await screen.findByText(text)).toBeTruthy();
    for (const [name, value] of Object.entries(VALID)) expect(document.querySelector(`form [name="${name}"]`).value).toBe(value);
    expect(document.body.textContent).not.toMatch(/has been sent/);
  });
  it.each([
    ["/contact?topic=stay", "topic", "Booking a Stay"], ["/contact?topic=%3Cb%3E&home=1", "topic", ""], ["/contact?topic=toString", "topic", ""], ["/partnerships?partner=agency", "partnerType", "Real Estate Agency"],
  ])("%s starts with the right choice", async (path, name, value) => {
    serve(true);
    await open(path);
    await formShown();
    expect(document.querySelector(`form [name="${name}"]`).value).toBe(value);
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
    expect(await screen.findByText(/Your message has been sent/)).toBeTruthy();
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
