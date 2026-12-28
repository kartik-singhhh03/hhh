import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { countNights } from "../../lib/shared/stayDates.mjs";
import { formatAed } from "../../lib/shared/money.mjs";
import Photo from "../components/Photo";
import { PhotoMissing, PriceLabel, PropertiesError } from "../components/PropertyStates";
import SearchForm from "../components/SearchForm";
import { shortDate } from "../components/AvailabilityCalendar";
import { useProperties } from "../context/PropertiesProvider";
import { describeProblem, nightsText } from "../lib/bookingMessages";
import { propertyFacts, publicTitle } from "../lib/propertyDisplay";
import { requestSearch } from "../lib/quoteApi";
import { findSearchProblems, matchHomes, NO_SEARCH, readSearch, SORTS, sortHomes, stayLink, toQuery } from "../lib/staySearch";

const count = (homes) => `${homes.length} holiday home${homes.length === 1 ? "" : "s"}`;
const FACTS = new Set(["guests", "bedrooms", "bathrooms", "area"]);

/** Asks the server about one stay. A newer search always replaces an older answer. */
function useStayResults(stay) {
  const key = stay ? `${stay.arrival}|${stay.departure}|${stay.guests}` : null;
  const [answer, setAnswer] = useState({ key: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!key) return undefined;
    const [arrival, departure, guests] = key.split("|");
    const controller = new AbortController();
    requestSearch({ arrival, departure, guests: Number(guests) }, controller.signal)
      .then((results) => setAnswer({ key, results: new Map(results.map((result) => [result.propertyId, result])) }))
      .catch((error) => { if (!controller.signal.aborted) setAnswer({ key, error }); });
    return () => controller.abort();
  }, [key, attempt]);
  const retry = useCallback(() => { setAnswer({ key: null }); setAttempt((n) => n + 1); }, []);
  return { ...(answer.key === key ? answer : {}), retry };
}

function Home({ home, search, price, reason, action }) {
  const facts = propertyFacts(home).filter(({ key }) => FACTS.has(key)).map(({ key, label, value }) => (key === "area" ? value : `${value} ${value === 1 ? label.toLowerCase().slice(0, -1) : label.toLowerCase()}`));
  return (
    <li className="search-home">
      <div className="search-home-photo">{home.photos.length > 0 ? <Photo property={home} index={0} sizes="(max-width: 600px) 100vw, 360px" width={720} height={480} /> : <PhotoMissing />}</div>
      <div>
        <h3>{publicTitle(home)}</h3>
        {home.generalLocation ? <p>{home.generalLocation}</p> : null}
        <p className="search-facts">{facts.join(", ")}</p>
        {reason ? <p className="search-reason">{reason}</p> : null}
      </div>
      <div className="search-price">
        {price}
        <Link className={reason ? "btn-outline" : "btn-primary-dark"} to={stayLink(home, reason ? NO_SEARCH : search)} aria-label={`${action}: ${publicTitle(home)}`}>{action}</Link>
      </div>
    </li>
  );
}

/** Search over all homes. The search is in the address, so it can be reloaded and shared. */
export default function Search() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { status, properties, reload } = useProperties();
  const search = readSearch(params);
  const query = toQuery(search);
  const hasDates = Boolean(search.arrival && search.departure);
  const [problem] = Object.values(findSearchProblems(search));
  const { results, error, retry } = useStayResults(hasDates && !problem ? search : null);
  const waiting = status === "loading" || (hasDates && !problem && !results && !error);

  const inArea = matchHomes(properties, { area: search.area, guests: 1 });
  let shown;
  let others = [];
  if (hasDates) {
    const found = (home) => results?.get(home.id);
    shown = sortHomes(inArea.filter((home) => found(home)?.status === "available"), search.sort, (home) => found(home).totalFils);
    others = inArea.filter((home) => found(home)?.status !== "available");
  } else {
    shown = sortHomes(matchHomes(properties, search), search.sort, (home) => home.startingPrice?.amountFils);
  }

  const reasonOf = (home) => {
    const result = results?.get(home.id);
    return result?.status === "unavailable"
      ? describeProblem(result.reason, home.maxGuests, "Not available for this stay.")
      : "We could not confirm this home right now. Please check its calendar.";
  };

  let body;
  if (status === "error") body = <PropertiesError onRetry={reload} />;
  else if (hasDates && problem) body = <div className="property-message" role="alert"><h2>Please check your dates</h2><p>{problem}</p></div>;
  else if (waiting) body = <div role="status" aria-busy="true" aria-label="Searching for homes"><div className="property-skeleton search-loading" /><div className="property-skeleton search-loading" /></div>;
  else if (error) {
    body = (
      <div className="property-message" role="alert">
        <h2>We couldn&apos;t check availability</h2>
        <p>{describeProblem(error, null, "Please try again in a moment. Nothing was booked.")}</p>
        <button type="button" className="btn-primary-dark" onClick={retry}>Try again</button>
      </div>
    );
  } else {
    const nights = hasDates ? nightsText(countNights(search.arrival, search.departure)) : null;
    body = (
      <>
        <div className="search-bar">
          <div role="status">
            <h2>{shown.length === 0 ? (hasDates ? "No home is free for this search" : "No home fits this search") : hasDates ? `${count(shown)} available` : count(shown)}</h2>
            <p>{hasDates ? `${shortDate(search.arrival)} to ${shortDate(search.departure)}, ${nights}, ${search.guests} guest${search.guests === 1 ? "" : "s"}` : "Choose dates to see which homes are free, and the full price."}</p>
          </div>
          {shown.length > 1 ? (
            <label className="search-sort">Sort by
              <select value={search.sort} onChange={(event) => setParams(toQuery({ ...search, sort: event.target.value }), { replace: true, preventScrollReset: true })}>
                {Object.entries(SORTS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          ) : null}
        </div>
        {shown.length > 0 ? (
          <ul className="search-list">
            {shown.map((home) => (
              <Home
                key={home.id} home={home} search={search} action={hasDates ? "View and book" : "Check dates"}
                price={hasDates ? <><div className="price">{formatAed(results.get(home.id).totalFils)}</div><div className="per">total for {nights}</div></> : <PriceLabel price={home.startingPrice} />}
              />
            ))}
          </ul>
        ) : <p>Try other dates, fewer guests or another area.{others.length > 0 ? " Below you see why each home does not fit." : ""}</p>}
        {others.length > 0 ? (
          <section className="search-others" aria-labelledby="others-title">
            <div className="search-bar"><h2 id="others-title">Not available for this stay</h2></div>
            <ul className="search-list">{others.map((home) => <Home key={home.id} home={home} search={search} reason={reasonOf(home)} action="See its calendar" />)}</ul>
          </section>
        ) : null}
        {hasDates && shown.length > 0 ? <p className="search-note">Prices come from Lodgify at this moment, in AED, with every guest counted as an adult. A search does not reserve anything. The price and the dates are checked again before you go to the checkout.</p> : null}
      </>
    );
  }

  return (
    <main className="search-page">
      <header className="search-head">
        <div className="container">
          <h1>Find Your Holiday Home</h1>
          <p>Search all our homes at once. Each result comes from that home&apos;s own live calendar.</p>
          <SearchForm key={query} initial={search} busy={waiting && status !== "loading"} onSearch={(next) => navigate(`/search${toQuery({ ...next, sort: search.sort })}`)} />
        </div>
      </header>
      <section className="search-results" aria-label="Results"><div className="container">{body}</div></section>
    </main>
  );
}
