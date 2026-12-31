// @vitest-environment jsdom
import { act, cleanup, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { StrictMode } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App.jsx";
import { PropertiesProvider } from "../src/context/PropertiesProvider.jsx";
import { clearPropertyCache } from "../src/lib/propertiesApi.js";
import { addDays, todayInDubai } from "../lib/shared/stayDates.mjs";
import { tidyWidgetText } from "../src/components/lodgifyTheme.js";
import { formatStartingPrice, propertyFacts, summarise } from "../src/lib/propertyDisplay.js";
import { createLodgifyClient } from "../lib/lodgify/client.mjs";
import { createPropertyHandlers } from "../lib/lodgify/propertiesHandler.mjs";
import { createBookingHandlers, createBookingServices } from "../lib/lodgify/bookingHandlers.mjs";
import { browser } from "../src/lib/quoteApi.js";
import { createPropertyService } from "../lib/lodgify/propertyService.mjs";
import { allProperties, availabilityAnswer, fakeLodgify, json, period, quoteAnswer, quoteRefusal, rateCalendar, studio } from "./fixtures/lodgify.mjs";

// A busy computer can need more than the default second. Only failures wait this long.
configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 60_000 });

/** The browser code talks to the real API handlers, over mocked Lodgify data. */
function serve(entries = allProperties(), { override, lodgify } = {}) {
  const quiet = () => {};
  const client = createLodgifyClient({ apiKey: "k", fetchImpl: fakeLodgify(entries, { override: lodgify }).fetchImpl, log: quiet });
  const properties = createPropertyService({ client, log: quiet });
  const handlers = createPropertyHandlers({ service: properties, log: quiet });
  const booking = createBookingHandlers({ services: createBookingServices({ client, log: quiet }), log: quiet });
  const requests = [];
  const fetchMock = vi.fn(async (path, init) => {
    requests.push({ path, signal: init?.signal });
    const custom = await override?.(path, requests.length);
    if (custom) return custom;
    const res = { headers: {}, setHeader() {}, end(body) { this.body = body; } };
    await (booking[/^\/api\/(availability|quote|checkout)\?/.exec(path)?.[1]] ?? (path === "/api/properties" ? handlers.list : handlers.detail))({ method: "GET", url: path }, res);
    return json(res.body, res.statusCode);
  });
  vi.stubGlobal("fetch", fetchMock);
  return requests;
}
const open = (path) =>
  render(
    <StrictMode>
      <MemoryRouter initialEntries={[path]}>
        <PropertiesProvider><App /></PropertiesProvider>
      </MemoryRouter>
    </StrictMode>,
  );
/** Property data requests, without the booking calendar. */
const catalogue = (requests) => requests.map((r) => r.path).filter((path) => path.startsWith("/api/properties"));
const page = () => document.body.textContent;
const cards = () => [...document.querySelectorAll(".property-wrap:not([aria-busy])")];
const photosIn = (selector) => [...document.querySelectorAll(`${selector} img`)].map((img) => img.getAttribute("src"));
const pending = () => new Promise(() => {});
const INVENTED = /AED|650|850|From\b.*night/;

beforeEach(() => {
  clearPropertyCache();
  window.scrollTo = () => {};
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
  document.title = "";
});
afterEach(() => {
  cleanup();
  document.head.innerHTML = "";
});

describe("homepage", () => {
  it("shows every property from the API with its own facts, photo, link and price", async () => {
    serve();
    open("/");
    await waitFor(() => expect(cards()).toHaveLength(3));
    const [one, two, studioCard] = cards();
    expect(one.querySelector(".property-title").textContent).toBe("1 Bedroom Apartment on Hayat Island");
    expect(one.textContent).not.toContain("HHH");
    expect(one.querySelector(".price").textContent).toBe("From AED 209.00");
    expect(one.querySelector(".per").textContent).toBe("/ night");
    expect(two.querySelector(".price").textContent).toBe("From AED 429.00");
    expect(two.querySelector(".property-location").textContent).toContain("Marjan Island, Ras al Khaimah");
    expect(studioCard.querySelector(".price").textContent).toBe("From AED 136.00");
    expect([...studioCard.querySelectorAll(".spec-value")].map((n) => n.textContent)).toEqual(["2", "1", "1", "490 ft²"]);
    expect(studioCard.querySelector("img").src).toContain("848600-cover.jpg");
    expect(within(studioCard).getByRole("link", { name: /Know More/ }).getAttribute("href")).toBe("/property/848600");
  });

  it("shows a fourth property, also in the menu, without a code change", async () => {
    const extra = studio();
    extra.item = { ...extra.item, id: 999001, name: "Fourth home" };
    serve([...allProperties(), extra]);
    open("/");
    await waitFor(() => expect(cards()).toHaveLength(4));
    expect(document.querySelectorAll(".nav-dropdown-item")).toHaveLength(4);
    expect(document.querySelector('.nav-dropdown-item[href="/property/999001"]').textContent).toContain("Fourth home");
  });

  it("shows no property and no price while loading", () => {
    serve([], { override: pending });
    open("/");
    expect(screen.getByLabelText("Loading properties")).toBeTruthy();
    expect(cards()).toHaveLength(0);
    expect(document.querySelector("#property").textContent).not.toMatch(INVENTED);
    expect(document.querySelector(".nav-dropdown-menu").textContent).not.toMatch(INVENTED);
    expect(document.querySelector("#gallery")).toBeNull();
  });

  it("shows an honest error without prices, and recovers on retry", async () => {
    let down = true;
    serve(allProperties(), { override: () => (down ? json({ error: { code: "LODGIFY_UNAVAILABLE" } }, 503) : null) });
    open("/");
    const alert = await screen.findByRole("alert");
    expect(cards()).toHaveLength(0);
    expect(document.querySelector("#property").textContent).not.toMatch(INVENTED);
    down = false;
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(cards()).toHaveLength(3));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows a message when there are no active properties", async () => {
    serve([]);
    open("/");
    expect(await screen.findByText("New homes are on the way")).toBeTruthy();
    expect(cards()).toHaveLength(0);
  });

  it("asks for dates when a price is not confirmed, and hides unknown facts", async () => {
    const entry = studio();
    entry.item.currency_code = "EUR";
    entry.rooms = [];
    serve([entry]);
    open("/");
    await waitFor(() => expect(cards()).toHaveLength(1));
    expect(cards()[0].querySelector(".property-price-tag").textContent).toBe("Select dates for price");
    expect(cards()[0].querySelector(".property-specs")).toBeNull();
    expect(cards()[0].textContent).not.toMatch(/—|null|undefined|NaN/);
  });

  it("builds its gallery only from the properties' own photos", async () => {
    serve();
    open("/");
    await waitFor(() => expect(photosIn(".gallery-grid")).toHaveLength(5));
    expect(photosIn(".gallery-grid").every((src) => src.startsWith("https://l.icdbcdn.com/oh/"))).toBe(true);
    fireEvent.click(document.querySelector(".gallery-item"));
    expect(document.querySelector("#lightboxImg").getAttribute("src")).toBe(photosIn(".gallery-grid")[0]);
  });
});

describe("property page", () => {
  it.each([[848600, "Studio", "From AED 136.00"], [761286, "1 Bedroom", "From AED 209.00"], [796112, "2 Bedroom Apartment on Marjan Island", "From AED 429.00"]])("shows only property %i", async (id, name, price) => {
    const requests = serve();
    open(`/property/${id}`);
    await waitFor(() => expect(document.querySelector(".pd-title")?.textContent).toContain(name));
    expect(document.querySelector(".pd-price-block .price").textContent).toBe(price);
    expect(photosIn(".pd-gallery").length).toBeGreaterThan(0);
    expect(photosIn(".pd-gallery").every((src) => src.includes(`/${id}-`))).toBe(true);
    await waitFor(() => expect(requests.map((r) => r.path)).toContain(`/api/properties/${id}`));
    await waitFor(() => expect(document.title).toContain(name));
    expect(document.title).not.toMatch(/\d{6}|HHH/);
    expect(document.querySelector('link[rel="canonical"]').href).toBe(`https://holidayhomehost.ae/property/${id}`);
    expect(document.querySelector('meta[name="description"]').content.length).toBeGreaterThan(20);
  });

  it("shows amenities, house rules, policies and the general area", async () => {
    serve();
    open("/property/848600");
    await waitFor(() => expect(document.querySelector(".pd-title")).toBeTruthy());
    expect(page()).toContain("Check-in from 3:00 PM");
    expect(page()).toContain("Adults only");
    expect(page()).toContain("No pets allowed");
    expect(page()).toContain("Smoking is only allowed on the balcony.");
    expect(page()).toContain("Refrigerator");
    expect(document.querySelector(".pd-location-address a").href).toContain("Hayat%20Island%2C%20Mina%20Al%20Arab");
  });

  it.each(["/property/123456", "/property/abc", "/property/0"])("never shows another property at %s", async (path) => {
    serve();
    open(path);
    expect(await screen.findByText("Property Not Found")).toBeTruthy();
    expect(document.querySelector(".pd-title")).toBeNull();
    expect(document.querySelector(".pd-page").textContent).not.toMatch(/AED|Bedroom|Studio/);
    expect(document.title).toBe("Property Not Found | Holiday Home Host");
  });

  it("refuses an answer for a different property than the one asked for", async () => {
    const wrong = { property: { id: 761286, name: "Wrong home", photos: [], amenities: [] } };
    serve(allProperties(), { override: (path) => (path === "/api/properties" ? json({ error: {} }, 503) : json(wrong)) });
    open("/property/848600");
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(page()).not.toContain("Wrong home");
  });

  it("offers a retry, with no facts or prices, when Lodgify is down", async () => {
    serve([], { override: () => json({ error: { code: "LODGIFY_TIMEOUT" } }, 504) });
    open("/property/848600");
    expect(within(await screen.findByRole("alert")).getByRole("button", { name: "Try again" })).toBeTruthy();
    expect(document.querySelector(".pd-page").textContent).not.toMatch(INVENTED);
  });

  it("copes with no photos and with a single photo", async () => {
    const none = studio();
    none.item.image_url = null;
    none.rooms[0].images = [];
    serve([none]);
    open("/property/848600");
    expect(await screen.findByText("Photos coming soon")).toBeTruthy();
    expect(photosIn(".pd-gallery")).toEqual([]);
    cleanup();
    clearPropertyCache();
    const single = studio();
    single.rooms[0].images = single.rooms[0].images.slice(0, 1);
    serve([single]);
    open("/property/848600");
    await waitFor(() => expect(photosIn(".pd-gallery")).toHaveLength(1));
    expect(document.querySelector(".pd-thumbs")).toBeNull();
  });

  it("opens the lightbox on the property's own photos and moves through them", async () => {
    serve();
    open("/property/796112");
    await waitFor(() => expect(photosIn(".pd-gallery")).toHaveLength(3));
    fireEvent.click(document.querySelector(".pd-hero-img"));
    fireEvent.click(screen.getByRole("button", { name: "Next image" }));
    expect(document.querySelector(".pd-lb-counter").textContent.replace(/\s/g, "")).toBe("2/3");
    expect(document.querySelector(".pd-lightbox img").src).toContain("796112-living");
    expect(document.querySelector(".pd-lightbox img").alt).toBe("2 Bedroom Apartment on Marjan Island – Living room");
  });

  it.each([["hayat-island-sea-view", "1 Bedroom"], ["pacific-marjan-island-sea-view", "2 Bedroom"], ["848600", "Studio"]])("keeps the old link /properties/%s working", async (slug, name) => {
    serve();
    open(`/properties/${slug}`);
    await waitFor(() => expect(document.querySelector(".pd-title")?.textContent).toContain(name));
  });
});

describe("gallery page", () => {
  it("shows every photo of every property, and filters by property", async () => {
    serve();
    open("/gallery");
    await waitFor(() => expect(photosIn(".gp-grid")).toHaveLength(9));
    fireEvent.click(screen.getByRole("button", { name: /^2 Bedroom Apartment on Marjan Island/ }));
    expect(photosIn(".gp-grid")).toHaveLength(3);
    expect(photosIn(".gp-grid").every((src) => src.includes("/796112-"))).toBe(true);
  });
  it("shows an error instead of old photos when the API fails", async () => {
    serve([], { override: () => json({}, 500) });
    open("/gallery");
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(photosIn(".gp-page")).toEqual([]);
  });
});

describe("requests", () => {
  it("asks for the list once, however many components use it", async () => {
    const requests = serve();
    open("/");
    await waitFor(() => expect(cards()).toHaveLength(3));
    expect(requests.map((r) => r.path)).toEqual(["/api/properties"]);
  });
  it("asks once for the list and once for the property on a property page", async () => {
    const requests = serve();
    open("/property/848600");
    await waitFor(() => expect(document.querySelector(".pd-title")).toBeTruthy());
    await waitFor(() => expect(catalogue(requests)).toHaveLength(2));
    await new Promise((r) => setTimeout(r, 80));
    expect(catalogue(requests).sort()).toEqual(["/api/properties", "/api/properties/848600"]);
  });
  it("cancels a request when its page closes", async () => {
    const requests = serve([], { override: pending });
    const { unmount } = open("/property/848600");
    await waitFor(() => expect(requests).toHaveLength(2));
    unmount();
    await waitFor(() => expect(requests.every((r) => r.signal.aborted)).toBe(true));
  });
  it("removes prices, and says so, when a refresh fails after they expire", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      let down = false;
      serve(allProperties(), { override: () => (down ? json({}, 503) : null) });
      open("/");
      await waitFor(() => expect(cards()).toHaveLength(3));
      down = true;
      await act(() => vi.advanceTimersByTimeAsync(5 * 60_000 + 1000));
      await waitFor(() => expect(cards()[0].querySelector(".property-price-tag").textContent).toBe("Select dates for price"));
      expect(cards()).toHaveLength(3);
      expect(screen.getByText("Live prices are temporarily unavailable.")).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("booking journey", () => {
  const today = todayInDubai();
  const day = (n) => addDays(today, n);
  const NAMES = { 848600: "Studio", 761286: "1 Bedroom", 796112: "2 Bedroom" };
  const isPath = (name) => (path) => path.startsWith(`/api/${name}?`);
  const sent = (requests, name) => requests.map((r) => r.path).filter(isPath(name));
  const total = () => document.querySelector(".quote-total strong")?.textContent ?? null;
  const panel = () => document.querySelector(".stay-quote")?.textContent ?? "";
  const cell = (date) => document.querySelector(`[data-date="${date}"]`);
  const ready = () => waitFor(() => expect(document.querySelector(".calendar")).toBeTruthy());
  const show = (date) => {
    for (let i = 0; i < 5 && !cell(date); i += 1) fireEvent.click(screen.getByRole("button", { name: "Next month" }));
  };
  const pick = (date) => {
    show(date);
    fireEvent.click(cell(date));
  };
  const pickStay = (from = 10, to = 12) => [from, to].forEach((n) => pick(day(n)));
  const setGuests = (n) => fireEvent.change(screen.getByLabelText("Guests"), { target: { value: String(n) } });
  const check = () => fireEvent.click(screen.getByRole("button", { name: "Check price" }));
  const checkout = () => screen.queryByRole("button", { name: "Continue to Secure Checkout" });
  const start = async (options, id = 848600, entries) => {
    const requests = serve(entries, options);
    open(`/property/${id}`);
    await ready();
    return requests;
  };
  const priced = async (options, id) => {
    const requests = await start(options, id);
    pickStay();
    check();
    await waitFor(() => expect(checkout()).toBeTruthy());
    return requests;
  };
  let goTo;
  beforeEach(() => {
    goTo = vi.spyOn(browser, "goTo").mockImplementation(() => {});
  });

  describe("belongs to one property", () => {
    it("sends each card's button to its own property, and nothing to a shared booking box", async () => {
      serve();
      open("/");
      await waitFor(() => expect(cards()).toHaveLength(3));
      const links = cards().map((card) => within(card).getByRole("link", { name: /Check Availability/ }).getAttribute("href"));
      expect(links).toEqual(["/property/761286#availability", "/property/796112#availability", "/property/848600#availability"]);
      expect(document.querySelector("[data-rental-id], #lodgify-booking, a[href*='lodgify-booking']")).toBeNull();
    });

    it.each([848600, 761286, 796112])("keeps property %i from the calendar to the checkout", async (id) => {
      const requests = await priced({}, id);
      expect(sent(requests, "availability").every((path) => path === `/api/availability?propertyId=${id}`)).toBe(true);
      fireEvent.click(checkout());
      await waitFor(() => expect(goTo).toHaveBeenCalled());
      const query = `propertyId=${id}&arrival=${day(10)}&departure=${day(12)}&guests=1`;
      expect(sent(requests, "quote")).toEqual([`/api/quote?${query}`]);
      expect(sent(requests, "checkout")).toEqual([`/api/checkout?${query}`]);
      expect(goTo).toHaveBeenCalledWith(`https://checkout.lodgify.com/en/holiday-home-host/${id}/reservation?currency=AED&arrival=${day(10)}&departure=${day(12)}&adults=1`);
    });

    it("forgets everything when the visitor moves to another property, for all three in turn", async () => {
      const requests = await priced();
      for (const id of [761286, 796112, 848600]) {
        setGuests(2);
        fireEvent.click(document.querySelector(`.nav-dropdown-item[href="/property/${id}"]`));
        await waitFor(() => expect(document.querySelector(".pd-title").textContent).toContain(NAMES[id]));
        expect([total(), checkout()]).toEqual([null, null]);
        await ready();
        expect(panel()).toContain("Choose your arrival date.");
        expect(document.querySelector('[aria-pressed="true"]')).toBeNull();
        expect(screen.getByLabelText("Guests").value).toBe("1");
        expect(sent(requests, "availability").at(-1)).toBe(`/api/availability?propertyId=${id}`);
        pickStay();
        check();
        await waitFor(() => expect(total()).toBeTruthy());
        expect(sent(requests, "quote").at(-1)).toContain(`propertyId=${id}&`);
      }
    });

    it("ignores a slow calendar of the previous property", async () => {
      let late;
      serve(allProperties(), { override: (path) => (path.includes("availability?propertyId=848600") ? new Promise((resolve) => (late = resolve)) : null) });
      open("/property/848600");
      await waitFor(() => expect(late).toBeTruthy());
      await waitFor(() => expect(document.querySelector('.nav-dropdown-item[href="/property/796112"]')).toBeTruthy());
      fireEvent.click(document.querySelector('.nav-dropdown-item[href="/property/796112"]'));
      await ready();
      await act(async () => late(json({ propertyId: 848600, firstArrival: today, lastDeparture: day(90), days: [{ date: today, available: false }] })));
      expect(screen.getByLabelText("Guests").options).toHaveLength(5);
      pickStay();
      expect(panel()).toContain("2 nights");
    });

    it("shows an error for a calendar of another property", async () => {
      serve(allProperties(), { override: (path) => (isPath("availability")(path) ? json({ propertyId: 761286, firstArrival: today, lastDeparture: day(90), days: [] }) : null) });
      open("/property/848600");
      await waitFor(() => expect(panel()).toContain("Availability can't be loaded"));
      expect(document.querySelector(".calendar")).toBeNull();
    });

    it("offers no booking at all for an unknown property", async () => {
      const requests = serve();
      open("/property/123456");
      expect(await screen.findByText("Property Not Found")).toBeTruthy();
      expect(document.querySelector(".stay-quote")).toBeNull();
      expect(sent(requests, "availability")).toEqual([]);
    });
  });

  describe("calendar", () => {
    // The usual rates have a longer minimum stay on one fixed date, which "in 3 days" sometimes hits.
    const taken = { lodgify: (path, q) => (path === "/v2/rates/calendar" ? json(rateCalendar(q.get("StartDate"), q.get("EndDate"), { minStay: () => 2 })) : path === "/v2/availability/848600" ? json(availabilityAnswer(848600, [period(today, day(4), 1), period(day(5), day(9), 0), period(day(10), day(40), 1), period(day(41), day(89), 0, 77)])) : null) };
    const label = (n) => (show(day(n)), cell(day(n)).getAttribute("aria-label"));

    it("allows no booking while it loads", () => {
      serve(allProperties(), { override: (path) => (isPath("availability")(path) ? pending() : null) });
      open("/property/848600");
      return waitFor(() => {
        expect(screen.getByLabelText("Loading availability")).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Check price" })).toBeNull();
      });
    });

    it("shows an error instead of dates when it fails, and recovers on retry", async () => {
      let down = true;
      serve(allProperties(), { override: (path) => (down && isPath("availability")(path) ? json({ error: { code: "LODGIFY_UNAVAILABLE" } }, 503) : null) });
      open("/property/848600");
      const alert = await screen.findByRole("alert");
      expect(document.querySelector(".calendar-day")).toBeNull();
      expect(screen.queryByRole("button", { name: "Check price" })).toBeNull();
      down = false;
      fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
      await ready();
    });

    it("names free, taken and restricted dates, and accepts a taken date only as departure", async () => {
      await start(taken);
      expect([0, 5, 4].map(label).map((text) => text.split(", ").slice(2).join(", "))).toEqual(["available for arrival", "unavailable", "available, but not for this choice"]);
      fireEvent.click(cell(day(5)));
      expect(panel()).toContain("These dates are not available");
      pick(day(3)); // nights 3 and 4 are free, and the next guest arrives on 5
      expect(label(5)).toContain("available for departure");
      expect(label(6)).toContain("unavailable");
      pick(day(5));
      expect(panel()).toContain("2 nights");
    });

    it("explains the minimum stay instead of accepting a shorter one", async () => {
      await start();
      pick(day(10));
      fireEvent.click(cell(day(11)));
      expect(panel()).toContain("The minimum stay for these dates is 2 nights.");
      expect(panel()).toContain("Now choose your departure date");
    });

    it("explains the maximum stay", async () => {
      await start({ lodgify: (path, q) => (path === "/v2/rates/calendar" ? json(rateCalendar(q.get("StartDate"), q.get("EndDate"), { maxStay: () => 3 })) : null) });
      pick(day(10));
      show(day(14));
      fireEvent.click(cell(day(14)));
      expect(panel()).toContain("The maximum stay for these dates is 3 nights.");
    });

    it("can be used with the keyboard, with one tab stop", async () => {
      await start();
      expect(document.querySelectorAll('.calendar-day[tabindex="0"]')).toHaveLength(1);
      const from = document.querySelector('.calendar-day[tabindex="0"]');
      const date = from.dataset.date;
      from.focus();
      fireEvent.keyDown(from, { key: "ArrowDown" });
      expect(document.activeElement.dataset.date).toBe(addDays(date, 7));
      fireEvent.keyDown(document.activeElement, { key: "ArrowLeft" });
      expect(document.activeElement.dataset.date).toBe(addDays(date, 6));
    });

    it("moves only between the months that can be booked", async () => {
      await start();
      expect(screen.getByRole("button", { name: "Previous month" }).disabled).toBe(true);
      const next = screen.getByRole("button", { name: "Next month" });
      for (let i = 0; i < 5; i += 1) fireEvent.click(next);
      expect(next.disabled).toBe(true);
    });

    it("drops the price when a refresh shows that the dates are taken", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      try {
        let gone = false;
        serve(allProperties(), {
          override: (path) => (gone && isPath("availability")(path)
            ? json({ propertyId: 848600, firstArrival: today, lastDeparture: day(90), days: [{ date: today, available: false, checkIn: false }] }) : null),
        });
        open("/property/848600");
        await ready();
        pickStay();
        check();
        await waitFor(() => expect(checkout()).toBeTruthy());
        gone = true;
        await act(() => vi.advanceTimersByTimeAsync(61_000));
        await waitFor(() => expect(checkout()).toBeNull());
        expect(total()).toBeNull();
        expect(panel()).toContain("These dates are not available");
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe("price", () => {
    it("shows no amount and no checkout before a quote is asked for", async () => {
      const requests = await start();
      expect(screen.getByRole("button", { name: "Check price" }).disabled).toBe(true);
      pickStay();
      expect(panel()).not.toMatch(/AED ?\d|Total/);
      expect(checkout()).toBeNull();
      expect(sent(requests, "quote")).toEqual([]);
    });

    it("shows Lodgify's lines and total, and makes no unapproved claim", async () => {
      await start();
      pickStay();
      setGuests(2);
      check();
      await waitFor(() => expect(total()).toBe("AED 998.42"));
      expect([...document.querySelectorAll(".quote-line")].map((n) => [n.querySelector("dt").textContent, n.querySelector("dd").textContent])).toEqual([
        ["Accommodation", "AED 750.00"], ["Discount", "-AED 22.50"], ["Cleaning fee", "AED 200.00"], ["Tourist tax", "AED 20.00"], ["Destination fee", "AED 50.92"],
      ]);
      expect(panel()).toContain("Total for 2 nights, 2 guests");
      expect(panel()).not.toMatch(/1,?500|deposit|authori[sz]ation|refund|(?:booking|reservation) confirmed|payment successful|NaN|undefined/i);
    });

    it.each([[848600, 2], [761286, 3], [796112, 5]])("offers property %i for at most %i guests", async (id, max) => {
      await start({}, id);
      expect([...screen.getByLabelText("Guests").options].map((o) => Number(o.value))).toEqual(Array.from({ length: max }, (_, i) => i + 1));
    });

    it("removes the price as soon as guests or dates change, and never reuses a quote", async () => {
      const requests = await priced();
      setGuests(2);
      expect([total(), checkout()]).toEqual([null, null]);
      setGuests(1);
      expect(total()).toBeNull();
      check();
      await waitFor(() => expect(total()).toBeTruthy());
      expect(sent(requests, "quote")).toHaveLength(2);
      pick(day(14));
      expect([total(), checkout()]).toEqual([null, null]);
      pick(day(17)); // a complete new stay must not bring the old price back
      expect([total(), checkout()]).toEqual([null, null]);
      expect(panel()).toContain("3 nights");
      fireEvent.click(screen.getByRole("button", { name: "Clear dates" }));
      expect(panel()).toContain("Choose your arrival date.");
    });

    it("removes the old total when a new check fails", async () => {
      let down = false;
      await priced({ override: (path) => (down && isPath("quote")(path) ? json({ error: { code: "LODGIFY_UNAVAILABLE" } }, 503) : null) });
      down = true;
      check();
      expect(total()).toBeNull();
      expect(await screen.findByText(/couldn't confirm the price/)).toBeTruthy();
      expect(checkout()).toBeNull();
    });

    it("ignores a slow price for a stay that is no longer selected", async () => {
      let answer;
      const requests = await start({ override: (path) => (isPath("quote")(path) ? new Promise((resolve) => (answer = resolve)) : null) });
      pickStay();
      check();
      await waitFor(() => expect(answer).toBeTruthy());
      setGuests(2);
      expect(requests.at(-1).signal.aborted).toBe(true);
      await act(async () => answer(json({ quote: { propertyId: 848600, arrival: day(10), departure: day(12), nights: 2, guests: 1, currency: "AED", breakdown: null, totalFils: 100 } })));
      expect(total()).toBeNull();
    });

    it("takes a quote away after 10 minutes", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      try {
        await priced();
        await act(() => vi.advanceTimersByTimeAsync(10 * 60_000 + 1000));
        expect([total(), checkout()]).toEqual([null, null]);
        expect(panel()).toContain("Please check the price again");
      } finally {
        vi.useRealTimers();
      }
    });

    it.each([
      [{ code: "MINIMUM_STAY_NOT_MET", details: { minimumNights: 4 } }, "The minimum stay for these dates is 4 nights."],
      [{ code: "MAXIMUM_STAY_EXCEEDED", details: { maximumNights: 30 } }, "The maximum stay for these dates is 30 nights."],
      [{ code: "DATES_UNAVAILABLE" }, "These dates are not available."], [{ code: "OUTSIDE_BOOKING_WINDOW" }, "too far ahead"],
      [{ code: "CHECK_IN_NOT_ALLOWED" }, "cannot start on this date"], [{ code: "TOO_MANY_GUESTS" }, "hosts up to 2 guests"],
      [{ code: "RATE_LIMITED" }, "wait a minute"], [{ code: "UNSUPPORTED_CURRENCY" }, "couldn't confirm the price"], [{ code: "SOMETHING_NEW" }, "couldn't confirm the price"],
    ])("explains %j, without an amount or a checkout", async (error, text) => {
      await start({ override: (path) => (isPath("quote")(path) ? json({ error }, 422) : null) });
      pickStay();
      check();
      await waitFor(() => expect(panel()).toContain(text));
      expect([total(), checkout()]).toEqual([null, null]);
    });

    const good = { propertyId: 848600, arrival: day(10), departure: day(12), nights: 2, guests: 1, currency: "AED", totalFils: 1000, breakdown: [{ type: "accommodation", amountFils: 1000 }] };
    it.each([
      ["another property", { propertyId: 761286 }], ["other guests", { guests: 2 }], ["other dates", { departure: "2030-01-01" }], ["euros", { currency: "EUR" }],
      ["a missing total", { totalFils: null }], ["a decimal total", { totalFils: 998.42 }], ["zero", { totalFils: 0 }],
    ])("refuses a price with %s", async (_, change) => {
      await start({ override: (path) => (isPath("quote")(path) ? json({ quote: { ...good, ...change } }) : null) });
      pickStay();
      check();
      await waitFor(() => expect(panel()).toContain("couldn't confirm the price"));
      expect([total(), checkout()]).toEqual([null, null]);
    });
    it.each([
      ["do not add up", [{ type: "accommodation", amountFils: 900 }]],
      ["include an unknown line", [{ type: "accommodation", amountFils: 900 }, { type: "mystery", amountFils: 100 }]],
      ["are missing", null],
    ])("shows only the total when the lines %s", async (_, breakdown) => {
      await start({ override: (path) => (isPath("quote")(path) ? json({ quote: { ...good, breakdown } }) : null) });
      pickStay();
      check();
      await waitFor(() => expect(total()).toBe("AED 10.00"));
      expect(document.querySelector(".quote-line")).toBeNull();
    });
  });

  describe("checkout", () => {
    it("stays here, and clears the stay, when the dates were taken in the meantime", async () => {
      let gone = false;
      const requests = await priced({ lodgify: (path) => (gone && path.startsWith("/v2/availability") ? json(availabilityAnswer(848600, [period(today, day(89), 0)])) : null) });
      gone = true;
      const before = sent(requests, "availability").length;
      fireEvent.click(checkout());
      await waitFor(() => expect(panel()).toContain("Availability has changed"));
      expect(goTo).not.toHaveBeenCalled();
      expect([total(), checkout()]).toEqual([null, null]);
      await waitFor(() => expect(sent(requests, "availability").length).toBeGreaterThan(before));
    });

    it("stays here when Lodgify no longer prices the stay", async () => {
      let refuse = false;
      await priced({ lodgify: (path) => (refuse && path.startsWith("/v2/quote") ? quoteRefusal("The house is already booked on these dates") : null) });
      refuse = true;
      fireEvent.click(checkout());
      await waitFor(() => expect(panel()).toContain("Availability has changed"));
      expect(goTo).not.toHaveBeenCalled();
    });

    it("shows a changed price first, and leaves only after a second click", async () => {
      let amount = 998.42;
      await priced({ lodgify: (path, q) => (path.startsWith("/v2/quote")
        ? json(quoteAnswer({ arrival: q.get("arrival"), departure: q.get("departure"), people: 1, total: amount })) : null) });
      amount = 1200;
      fireEvent.click(checkout());
      await waitFor(() => expect(total()).toBe("AED 1,200.00"));
      expect(panel()).toContain("price has just changed");
      expect(goTo).not.toHaveBeenCalled();
      fireEvent.click(checkout());
      await waitFor(() => expect(goTo).toHaveBeenCalledTimes(1));
    });

    const quote = { propertyId: 848600, arrival: day(10), departure: day(12), nights: 2, guests: 1, currency: "AED", totalFils: 99842, breakdown: null };
    const link = (id, host = "checkout.lodgify.com") => `https://${host}/en/holiday-home-host/${id}/reservation?currency=AED&arrival=${day(10)}&departure=${day(12)}&adults=1`;
    it.each([
      ["another host", { checkoutUrl: link(848600, "checkout.lodgify.com.evil.example"), quote }], ["another property's link", { checkoutUrl: link(761286), quote }],
      ["another property's price", { checkoutUrl: link(848600), quote: { ...quote, propertyId: 761286 } }], ["a script link", { checkoutUrl: "javascript:alert(1)", quote }], ["no link", { quote }],
    ])("never follows an answer with %s", async (_, body) => {
      await priced({ override: (path) => (isPath("checkout")(path) ? json(body) : null) });
      fireEvent.click(checkout());
      await waitFor(() => expect(panel()).toContain("couldn't open the checkout. Nothing was booked."));
      expect(goTo).not.toHaveBeenCalled();
      expect(checkout()).toBeNull();
    });

    it("does not leave if the visitor changes the stay while it is being checked", async () => {
      let answer;
      await priced({ override: (path) => (isPath("checkout")(path) ? new Promise((resolve) => (answer = resolve)) : null) });
      fireEvent.click(checkout());
      await waitFor(() => expect(answer).toBeTruthy());
      setGuests(2);
      await act(async () => answer(json({ checkoutUrl: link(848600), quote })));
      expect(goTo).not.toHaveBeenCalled();
    });

    it("checks everything again when the visitor comes back", async () => {
      await priced();
      fireEvent.click(checkout());
      await waitFor(() => expect(goTo).toHaveBeenCalled());
      act(() => { window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true })); });
      expect([total(), checkout()]).toEqual([null, null]);
      await ready();
    });
  });
});

describe("Lodgify booking widget text", () => {
  it("rewrites a real dirham sign, and never labels another amount AED", () => {
    expect(tidyWidgetText("From \u062f.\u0625 209 per night")).toBe("From AED 209 per night");
    expect(tidyWidgetText("\u062f.\u0625")).toBe(" AED ");
    for (const text of ["From 53 per night", "From €53 per night", "From EUR 53 per night", "From 53 \u062f.\u0643 per night", "From \u0644 53 per night", "Check-in "]) {
      expect(tidyWidgetText(text)).toBe(text);
    }
    expect(tidyWidgetText("G_People 2")).toBe(" 2");
  });
});

describe("wording", () => {
  const price = (changes) => formatStartingPrice({ amountFils: 20900, currency: "AED", per: "night", kind: "starting", ...changes });
  it("formats only confirmed AED starting prices", () => {
    expect([price(), price({ amountFils: 123456 }), price({ amountFils: 100000000 })]).toEqual(["From AED 209.00", "From AED 1,234.56", "From AED 1,000,000.00"]);
    expect([price({ currency: "EUR" }), price({ amountFils: 0 }), price({ amountFils: 209.5 }), price({ amountFils: null }), price({ per: "stay" }), price({ kind: "total" }), formatStartingPrice(null)]).toEqual(Array(7).fill(null));
  });
  it("leaves out unknown facts", () => {
    expect(propertyFacts({ maxGuests: null, bedrooms: 0, beds: null, bathrooms: undefined, floorArea: null })).toEqual([]);
  });
  it("shortens text at a word", () => {
    expect(summarise(`${"word ".repeat(80)}`).length).toBeLessThanOrEqual(280);
    expect(summarise("")).toBeNull();
  });
});

describe("other pages", () => {
  it.each(["/about", "/property-owners", "/services", "/commission", "/how-it-works", "/roi-calculator", "/partnerships", "/partnership-agreements", "/real-estate-agencies", "/contact"])("still opens %s", async (path) => {
    serve();
    open(path);
    await waitFor(() => expect(document.querySelector("h1")).toBeTruthy());
  });
});
