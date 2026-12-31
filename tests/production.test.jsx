// @vitest-environment jsdom
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEnquiryHandler } from "../lib/enquiry/handler.mjs";
import { createPropertyHandlers } from "../lib/lodgify/propertiesHandler.mjs";
import App from "../src/App.jsx";
import Icon from "../src/components/Icon.jsx";
import { listCountries } from "../lib/shared/phone.mjs";
import { FLAG_ORDER } from "../src/content/flagOrder.js";
import { PropertiesProvider } from "../src/context/PropertiesProvider.jsx";
import { BRAND_ICONS, UI_ICONS } from "../src/icons/paths.js";
import { clearPropertyCache } from "../src/lib/propertiesApi.js";
import { SITE_ORIGIN } from "../src/lib/seo.js";
import { buildWhatsAppUrl } from "../src/lib/whatsapp.js";
import { WITHHELD_ASSETS } from "../vite.withheldAssets.mjs";
import { json } from "./fixtures/lodgify.mjs";
import { PUBLIC_PROPERTIES } from "./fixtures/publicProperties.mjs";

vi.setConfig({ testTimeout: 60_000 });
// Everything real, except that a test can take the WhatsApp number away.
const approval = vi.hoisted(() => ({ whatsapp: undefined }));
vi.mock("../src/config/business.js", async (load) => {
  const real = await load();
  return { ...real, getApprovedBusinessValue: (key) => (key === "whatsappNumber" && approval.whatsapp !== undefined ? approval.whatsapp : real.getApprovedBusinessValue(key)) };
});

const NUMBER = "971585018581";
const read = (path) => readFileSync(path, "utf8");
const walk = (dir) => readdirSync(dir).flatMap((name) => (statSync(`${dir}/${name}`).isDirectory() ? walk(`${dir}/${name}`) : [`${dir}/${name}`]));
const open = async (path) => {
  render(<MemoryRouter initialEntries={[path]}><PropertiesProvider><App /></PropertiesProvider></MemoryRouter>);
  await waitFor(() => expect(document.querySelector("h1")).toBeTruthy(), { timeout: 10_000 });
};
const floating = () => document.querySelector(".whatsapp a");

beforeEach(() => {
  clearPropertyCache();
  window.scrollTo = () => {};
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("fetch", vi.fn(async (path) => {
    if (path === "/api/properties") return json({ properties: PUBLIC_PROPERTIES });
    const found = PUBLIC_PROPERTIES.find(({ id }) => path === `/api/properties/${id}`);
    return found ? json({ property: found }) : json({ error: { code: "LODGIFY_UNAVAILABLE" } }, 503);
  }));
});
afterEach(() => {
  cleanup();
  approval.whatsapp = undefined;
  delete document.elementsFromPoint;
  document.head.innerHTML = "";
});

describe("floating WhatsApp button", () => {
  it("disappears, with every other WhatsApp link, when there is no confirmed number", async () => {
    approval.whatsapp = null;
    await open("/");
    expect(floating()).toBeNull();
  });

  it.each(["/", "/property/848600", "/search", "/contact", "/property-owners", "/services", "/guest-faq", "/gallery", "/about", "/no-such-page"])("is on %s, once", async (path) => {
    await open(path);
    expect(document.querySelectorAll(".whatsapp a")).toHaveLength(1);
    for (const link of document.querySelectorAll('a[href*="wa.me"]')) expect(link.href).toContain(`https://wa.me/${NUMBER}`);
  });

  it("opens the confirmed number with an encoded message, safely in a new tab", async () => {
    await open("/");
    const link = screen.getByRole("link", { name: "Chat with us on WhatsApp" });
    const url = new URL(link.href);
    expect(url.origin + url.pathname).toBe(`https://wa.me/${NUMBER}`);
    expect(url.searchParams.get("text")).toBe("Hello Holiday Home Host! I'd like to enquire about your holiday homes.");
    expect(link.getAttribute("href")).not.toMatch(/ /);
    expect([link.target, link.rel]).toEqual(["_blank", "noopener noreferrer"]);
    expect(link.querySelector("path").getAttribute("d")).toBe(BRAND_ICONS.whatsapp);
    link.focus();
    expect(document.activeElement).toBe(link);
  });

  it.each([null, "", "+971500000000", "0501234567", "971 50 000", "abc"])("refuses the number %s", (number) => expect(buildWhatsAppUrl(number, "x")).toBeNull());

  it("moves up when a control lies under it, instead of covering it", async () => {
    const under = document.createElement("button");
    document.elementsFromPoint = (_x, y) => (y > -72 ? [under] : []);
    await open("/");
    fireEvent.scroll(window);
    await waitFor(() => expect(document.querySelector(".whatsapp").style.getPropertyValue("--lift")).toBe("-72px"));
    expect(document.querySelector(".whatsapp").classList.contains("whatsapp--aside")).toBe(false);
  });

  it("steps aside for the calendar and small controls, not for a large photo, and never while focused", async () => {
    await open("/");
    const under = document.createElement("button");
    let height = 48;
    under.getBoundingClientRect = () => ({ height });
    document.elementsFromPoint = () => [under];
    cleanup();
    vi.useFakeTimers();
    try {
      render(<MemoryRouter><PropertiesProvider><App /></PropertiesProvider></MemoryRouter>);
      const settle = () => act(() => { fireEvent.scroll(window); vi.advanceTimersByTime(400); });
      const aside = () => document.querySelector(".whatsapp").classList.contains("whatsapp--aside");
      settle();
      expect(aside()).toBe(true);
      height = 400;
      settle();
      expect(aside()).toBe(false);
      under.className = "stay-quote";
      settle();
      expect(aside()).toBe(true);
      act(() => floating().focus());
      settle();
      expect(aside()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps above the price bar, and moves only when motion is welcome", () => {
    const css = read("src/components/WhatsAppButton.css");
    for (const [line] of css.matchAll(/^.*animation:.*$/gm)) expect(line.trim()).toMatch(/^\.motion /);
    expect(css).toMatch(/:has\(\.pd-mobile-bar\) \.whatsapp \{ bottom: calc\(\d+px \+ env\(safe-area-inset-bottom\)\)/);
    expect(css).toMatch(/z-index: 800/); // below the price bar (900), header (1000) and photo viewer (9999)
  });
});

describe("icons", () => {
  const files = walk("src").filter((file) => /\.jsx?$/.test(file));

  it("shows the companies' own marks, with approved destinations only", async () => {
    await open("/");
    const mark = (name) => document.querySelector(`.footer-social a[aria-label*="${name}"]`);
    expect(mark("WhatsApp").href).toBe(`https://wa.me/${NUMBER}`);
    expect(mark("WhatsApp").querySelector("path").getAttribute("d")).toBe(BRAND_ICONS.whatsapp);
    expect(mark("Instagram").href).toBe("https://www.instagram.com/holidayhomehost");
    expect(mark("Instagram").querySelector("path").getAttribute("d")).toBe(BRAND_ICONS.instagram);
  });

  it("has a shape for every icon that the site names", () => {
    // These are connected to no page (see security.test.mjs).
    for (const file of files.filter((f) => !/components\/(?:Amenities|ContactForm)\.jsx/.test(f))) {
      for (const [, name] of read(file).matchAll(/(?:\bicon: |<Icon name=)"([a-z_]+)"/g)) expect(UI_ICONS[name] ?? BRAND_ICONS[name], `${file}: ${name}`).toBeTruthy();
    }
  });

  it("needs no icon font, so an icon can never appear as a word", () => {
    for (const file of ["index.html", ...files, ...walk("src").filter((f) => f.endsWith(".css"))]) expect(read(file), file).not.toMatch(/material-symbols-outlined|Material\+Symbols/);
    const { container } = render(<Icon name="bed" />);
    expect(container.textContent).toBe("");
    expect(container.firstChild.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("phone menu", () => {
  it("holds the page still while open, and lets go on Escape and after a choice", async () => {
    await open("/");
    const button = screen.getByRole("button", { name: "Toggle menu" });
    const locked = () => document.documentElement.classList.contains("menu-locked");
    fireEvent.click(button);
    expect(locked()).toBe(true);
    fireEvent.keyDown(window, { key: "Escape" });
    expect([locked(), button.getAttribute("aria-expanded")]).toEqual([false, "false"]);
    fireEvent.click(button);
    fireEvent.click(document.querySelector('#navLinks a[href="/about"]'));
    await waitFor(() => expect(locked()).toBe(false));
  });
});

describe("page structure", () => {
  it.each(["/", "/property/761286", "/contact", "/partnerships", "/guest-faq", "/gallery", "/no-such-page"])("%s has one main area that holds its one h1", async (path) => {
    await open(path);
    expect(document.querySelectorAll("main")).toHaveLength(1);
    expect(document.querySelectorAll("h1")).toHaveLength(1);
    expect(document.querySelector("main h1")).toBeTruthy();
  });
});

describe("browser icon", () => {
  it("is the company's monogram in every size that index.html names", () => {
    const links = [...read("index.html").matchAll(/<link rel="(icon|apple-touch-icon)" href="\/([^"]+)"/g)].map(([, rel, file]) => [rel, file]);
    expect(links).toEqual([["icon", "favicon.ico"], ["icon", "favicon.svg"], ["icon", "favicon-32.png"], ["icon", "favicon-16.png"], ["apple-touch-icon", "apple-touch-icon.png"]]);
    const size = (file) => readFileSync(`public/${file}`).readUInt32BE(16); // width in a PNG header
    expect([size("favicon-16.png"), size("favicon-32.png"), size("apple-touch-icon.png")]).toEqual([16, 32, 180]);
    expect(readFileSync("public/favicon.ico").readUInt16LE(4)).toBe(3); // three sizes
    expect(read("public/favicon.svg")).toMatch(/^<svg [^>]*><rect [^>]*fill="#15333B"\/><path fill="#F7F7E9"/);
  });
});

describe("telephone country flags", () => {
  it("has one flag for every country in the list", () => {
    expect([...FLAG_ORDER].sort()).toEqual(listCountries().map(({ code }) => code).sort());
  });
});

describe("search engines", () => {
  it("uses one official address everywhere", () => {
    expect(SITE_ORIGIN).toBe("https://holidayhomehost.ae");
    for (const file of ["index.html", "public/robots.txt", "public/sitemap.xml"]) {
      expect(read(file)).toContain(SITE_ORIGIN);
      expect(read(file), file).not.toContain("www.holidayhomehost.ae");
    }
  });

  it("lists every public page in the sitemap, and nothing unpublished", () => {
    const listed = [...read("public/sitemap.xml").matchAll(/<loc>https:\/\/holidayhomehost\.ae([^<]*)<\/loc>/g)].map(([, path]) => path);
    const routes = [...read("src/App.jsx").matchAll(/<Route\s+path="([^":*]+)"/g)].map(([, path]) => path);
    const homes = PUBLIC_PROPERTIES.map(({ id }) => `/property/${id}`);
    expect([...listed].sort()).toEqual([...routes, ...homes].sort());
    expect(read("public/robots.txt")).toMatch(/Disallow: \/api\//);
  });

  it("keeps unknown addresses out of the index, and known ones in", async () => {
    await open("/no-such-page");
    expect(document.querySelector('meta[name="robots"]').content).toBe("noindex");
    cleanup();
    await open("/about");
    expect(document.querySelector('meta[name="robots"]').content).toBe("index, follow");
  });
});

describe("hosting", () => {
  const headers = JSON.parse(read("vercel.json")).headers;
  const of = (source) => Object.fromEntries(headers.find((entry) => entry.source === source).headers.map(({ key, value }) => [key, value]));

  it("allows exactly the one inline script of the page", () => {
    const scripts = [...read("index.html").replace(/\r\n/g, "\n").matchAll(/<script>([\s\S]*?)<\/script>/g)];
    expect(scripts).toHaveLength(1);
    const hash = createHash("sha256").update(scripts[0][1]).digest("base64");
    const policy = of("/(.*)")["Content-Security-Policy"];
    expect(policy).toContain(`script-src 'self' 'sha256-${hash}';`);
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("frame-ancestors 'self'");
    expect(read("index.html")).not.toMatch(/\son\w+=/); // an inline handler would be blocked
  });

  it("does not freeze pictures whose name never changes", () => {
    expect(of("/:file.webp")["Cache-Control"]).not.toMatch(/immutable/);
    expect(of("/js/(.*)")["Cache-Control"]).toMatch(/immutable/);
  });

  it("withholds pictures from Git and the build, and no page uses them", () => {
    const source = walk("src").filter((file) => /\.(jsx?|css)$/.test(file) && !file.includes("src/data/")).map(read).join("\n") + read("index.html");
    for (const name of WITHHELD_ASSETS) {
      expect(read(".gitignore"), name).toContain(`/public/${name}`);
      expect(source, name).not.toContain(`/${name}`);
    }
  });

  it("fits screens with a notch", () => {
    expect(read("index.html")).toContain("viewport-fit=cover");
    expect(read("src/pages/PropertyDetails.css")).toMatch(/\.pd-mobile-bar \{[^}]*safe-area-inset-bottom/);
  });
});

describe("server limits", () => {
  const respond = () => ({ headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(body) { this.body = JSON.parse(body); } });
  const quiet = () => {};

  it("slows down repeated property requests", async () => {
    const service = { listPublicProperties: async () => ({ properties: [], partial: false, stale: false, fetchedAt: 0, expiresAt: 1000 }) };
    const { list } = createPropertyHandlers({ service, log: quiet, now: () => 0, limit: { limit: 2, windowMs: 60_000 } });
    const statuses = [];
    for (let i = 0; i < 3; i += 1) {
      const res = respond();
      await list({ method: "GET", url: "/api/properties", headers: {} }, res);
      statuses.push(res.statusCode);
    }
    expect(statuses).toEqual([200, 200, 429]);
  });

  it("refuses an oversized enquiry that does not state its size", async () => {
    const fetchImpl = vi.fn();
    const handler = createEnquiryHandler({ getEnv: () => ({ RESEND_API_KEY: "re_TESTONLY_12345", ENQUIRY_TO: "a@b.example", ENQUIRY_FROM: "w@b.example" }), fetchImpl, log: quiet });
    const res = respond();
    const body = { kind: "contact", submissionId: "11111111-1111-4111-8111-111111111111", fields: { name: "A", email: "a@b.example", topic: "General Enquiry", message: "Hi", extra: "x".repeat(30_000) } };
    await handler({ method: "POST", headers: { "content-type": "application/json" }, body }, res);
    expect(res.statusCode).toBe(400);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
