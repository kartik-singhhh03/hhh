import { useEffect, useRef, useState } from "react";
import { countNights } from "../../lib/shared/stayDates.mjs";
import { findStayProblem } from "../../lib/shared/stayRules.mjs";
import { describeProblem, nightsText } from "../lib/bookingMessages";
import { browser, requestCheckout, requestQuote } from "../lib/quoteApi";
import { useAvailability } from "../lib/useAvailability";
import AvailabilityCalendar, { shortDate } from "./AvailabilityCalendar";
import QuoteBreakdown from "./QuoteBreakdown";
import "./StayQuote.css";

/** Prices can change, so a quote left open is taken away after this time. */
const QUOTE_LIFETIME_MS = 10 * 60_000;

/** After these answers the calendar on screen is wrong, so it is loaded again. */
const CALENDAR_CHANGED = new Set([
  "DATES_UNAVAILABLE", "CHECK_IN_NOT_ALLOWED", "MINIMUM_STAY_NOT_MET", "MAXIMUM_STAY_EXCEEDED", "OUTSIDE_BOOKING_WINDOW", "ARRIVAL_IN_PAST",
]);

const IDLE = { status: "idle", quote: null, message: null };
const NO_DATES = { arrival: "", departure: "" };

/**
 * The booking journey of ONE property: calendar, guests, price, then Lodgify's
 * checkout. Give it a `key` with the property ID, so that nothing chosen for one
 * property can ever survive into another. It books nothing itself.
 *
 * @param {{ property: object, chosen?: { arrival: string, departure: string, guests: number } }} props
 *   `chosen`: the dates and guests of a search. They are checked like any other choice.
 */
export default function StayQuote({ property, chosen = null }) {
  const { id: propertyId, maxGuests } = property;
  const { status, calendar, dayByDate, reload } = useAvailability(propertyId);
  const [dates, setDates] = useState(() => (chosen ? { arrival: chosen.arrival, departure: chosen.departure } : NO_DATES));
  const [guests, setGuests] = useState(() => String(Math.min(chosen?.guests ?? 1, maxGuests ?? Infinity)));
  const [result, setResult] = useState(IDLE); // idle | loading | ready | leaving | error
  const request = useRef(null);
  const section = useRef(null);
  const { arrival, departure } = dates;

  useEffect(() => {
    // The page may finish loading after the browser looked for this section.
    if (window.location.hash === "#availability") section.current?.scrollIntoView?.();
    return () => request.current?.abort();
  }, []);

  // Coming back from the checkout page: check everything again.
  useEffect(() => {
    const onReturn = (event) => {
      if (!event.persisted) return;
      setResult(IDLE);
      reload();
    };
    window.addEventListener("pageshow", onReturn);
    return () => window.removeEventListener("pageshow", onReturn);
  }, [reload]);

  useEffect(() => {
    if (result.status !== "ready") return undefined;
    const timer = setTimeout(
      () => setResult({ status: "error", quote: null, message: "Prices can change. Please check the price again." }),
      QUOTE_LIFETIME_MS,
    );
    return () => clearTimeout(timer);
  }, [result]);

  // A price belongs to one stay, so any change removes it at once.
  const clearQuote = (message = null) => {
    request.current?.abort();
    setResult({ ...IDLE, message });
  };

  const stay = { propertyId, arrival, departure, guests: Number(guests) };
  // Checked again on every refresh of the calendar.
  const problem = calendar && departure ? findStayProblem(calendar, dayByDate, arrival, departure) : null;
  const complete = Boolean(calendar && departure && !problem);
  // Second safeguard: a price is shown only beside exactly the stay it is for.
  const isForThisStay = Object.keys(stay).every((key) => result.quote?.[key] === stay[key]);
  const quote = complete && isForThisStay ? result.quote : null;

  const start = (next) => {
    request.current?.abort();
    request.current = new AbortController();
    setResult(next);
    return request.current.signal;
  };

  const checkPrice = async (event) => {
    event.preventDefault();
    if (!complete) return;
    const signal = start({ status: "loading", quote: null, message: null });
    try {
      const fresh = await requestQuote(stay, signal);
      if (!signal.aborted) setResult({ status: "ready", quote: fresh, message: null });
    } catch (error) {
      if (signal.aborted) return;
      if (CALENDAR_CHANGED.has(error.code)) reload();
      setResult({
        status: "error", quote: null,
        message: describeProblem(error, maxGuests, "We couldn't confirm the price right now. Please try again in a moment."),
      });
    }
  };

  const continueToCheckout = async () => {
    const shown = quote;
    const signal = start({ status: "leaving", quote: shown, message: null });
    try {
      const { quote: fresh, checkoutUrl } = await requestCheckout(stay, signal);
      if (signal.aborted) return;
      if (fresh.totalFils !== shown.totalFils) {
        setResult({ status: "ready", quote: fresh, message: "The price has just changed. Please review the new total before you continue." });
        return;
      }
      browser.goTo(checkoutUrl);
    } catch (error) {
      if (signal.aborted) return;
      if (CALENDAR_CHANGED.has(error.code)) {
        setDates(NO_DATES);
        setResult({ status: "error", quote: null, message: "Availability has changed, and these dates can no longer be booked. Please choose different dates." });
        reload();
        return;
      }
      setResult({
        status: "error", quote: null,
        message: describeProblem(error, maxGuests, "We couldn't open the checkout. Nothing was booked. Please check the price again."),
      });
    }
  };

  const busy = result.status === "loading" || result.status === "leaving";
  const message = problem ? describeProblem(problem, maxGuests, "Please choose different dates.") : result.message;

  return (
    <div className="stay-quote" id="availability" ref={section}>
      {status === "loading" ? (
        <div role="status" aria-busy="true" aria-label="Loading availability">
          {message ? <p className="stay-quote-message">{message}</p> : null}
          <div className="property-skeleton stay-quote-calendar-loading" />
        </div>
      ) : null}
      {status === "error" ? (
        <div role="alert">
          <p className="stay-quote-message">Availability can&apos;t be loaded right now, so dates can&apos;t be chosen.</p>
          <button type="button" className="btn-primary-dark" onClick={reload}>Try again</button>
        </div>
      ) : null}

      {calendar ? (
        <div className="stay-quote-grid">
          <div className="stay-quote-dates">
            <p className="stay-quote-step" aria-live="polite">
              {!arrival ? "Choose your arrival date." : !departure ? `Arrival ${shortDate(arrival)}. Now choose your departure date.`
                : `${shortDate(arrival)} to ${shortDate(departure)}, ${nightsText(countNights(arrival, departure))}`}
              {arrival ? (
                <button type="button" className="stay-quote-clear" onClick={() => { setDates(NO_DATES); clearQuote(); }}>Clear dates</button>
              ) : null}
            </p>
            <AvailabilityCalendar
              calendar={calendar} dayByDate={dayByDate} arrival={arrival} departure={departure}
              onSelect={(next) => { setDates(next); clearQuote(); }}
              onProblem={(why) => { if (!quote) clearQuote(why && describeProblem(why, maxGuests, "This date can't be chosen.")); }}
            />
          </div>
          <div className="stay-quote-side">
            <dl className="stay-quote-chosen">
              <div><dt>Arrival</dt><dd>{arrival ? shortDate(arrival) : "Choose a date"}</dd></div>
              <div><dt>Departure</dt><dd>{departure ? shortDate(departure) : "Choose a date"}</dd></div>
            </dl>
            <form className="stay-quote-form" onSubmit={checkPrice}>
              <label>
                Guests
                {maxGuests ? (
                  <select value={guests} onChange={(e) => { setGuests(e.target.value); clearQuote(); }}>
                    {Array.from({ length: maxGuests }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
                  </select>
                ) : (
                  <input type="number" required min="1" step="1" value={guests} onChange={(e) => { setGuests(e.target.value); clearQuote(); }} />
                )}
              </label>
              <button type="submit" className={quote ? "btn-outline" : "btn-primary-dark"} disabled={!complete || busy}>
                {result.status === "loading" ? "Checking price…" : "Check price"}
              </button>
            </form>
            <div aria-live="polite" aria-busy={busy}>
              {result.status === "loading" ? <div className="property-skeleton stay-quote-loading" /> : null}
              {status !== "error" && message ? <p className="stay-quote-message">{message}</p> : null}
              {quote ? <QuoteBreakdown quote={quote} /> : null}
            </div>
            {quote ? (
              <div className="stay-quote-checkout">
                <button type="button" className="btn-primary-dark" onClick={continueToCheckout} disabled={busy}>
                  {result.status === "leaving" ? "Checking availability…" : "Continue to Secure Checkout"}
                </button>
                <p className="quote-note">You will finish your booking on Lodgify&apos;s website. Nothing is booked until Lodgify confirms it.</p>
              </div>
            ) : null}
            <p className="quote-note">
              Prices are in AED, with every guest counted as an adult. Checking a price does not reserve the dates.
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
