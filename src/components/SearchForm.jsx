import { useId, useState } from "react";
import { useProperties } from "../context/PropertiesProvider";
import { listAreas } from "../lib/propertyDisplay";
import { findSearchProblems, NO_SEARCH, searchLimits } from "../lib/staySearch";
import "./SearchForm.css";

/**
 * Area, dates and guests. Areas and the number of guests come from the homes that
 * Lodgify lists, so a new home changes them by itself. Dates are optional.
 *
 * @param {{ initial?: object, onSearch: (search: object) => void, busy?: boolean }} props
 */
export default function SearchForm({ initial = NO_SEARCH, onSearch, busy = false }) {
  const { properties } = useProperties();
  const [search, setSearch] = useState(initial);
  const [problems, setProblems] = useState({});
  const id = useId();
  const areas = listAreas(properties);
  const most = Math.max(1, search.guests, ...properties.map((home) => home.maxGuests ?? 1));
  const limits = searchLimits(search.arrival);

  const change = (name) => (event) => {
    const value = name === "guests" ? Number(event.target.value) : event.target.value;
    setProblems({});
    setSearch((previous) => ({ ...previous, [name]: value, ...(name === "arrival" && previous.departure && value >= previous.departure && { departure: "" }) }));
  };
  const submit = (event) => {
    event.preventDefault();
    const found = findSearchProblems(search);
    setProblems(found);
    if (Object.keys(found).length > 0) return event.currentTarget.elements[Object.keys(found)[0]].focus();
    return onSearch(search);
  };
  const field = (name) => ({
    id: `${id}-${name}`, name, value: search[name], onChange: change(name),
    "aria-invalid": problems[name] ? true : undefined, "aria-describedby": problems[name] ? `${id}-${name}-error` : undefined,
  });
  const problem = (name) => (problems[name] ? <p className="search-problem" id={`${id}-${name}-error`} role="alert">{problems[name]}</p> : null);

  return (
    <form className="search-form" onSubmit={submit} noValidate role="search" aria-label="Find a holiday home">
      <div className="search-field search-field--area">
        <label htmlFor={`${id}-area`}>Area</label>
        <select {...field("area")}>
          <option value="">All areas</option>
          {[...new Set([...areas, search.area].filter(Boolean))].map((area) => <option key={area}>{area}</option>)}
        </select>
      </div>
      <div className="search-field">
        <label htmlFor={`${id}-arrival`}>Arrival</label>
        <input type="date" {...field("arrival")} min={limits.firstArrival} max={limits.lastArrival} />
        {problem("arrival")}
      </div>
      <div className="search-field">
        <label htmlFor={`${id}-departure`}>Departure</label>
        <input type="date" {...field("departure")} min={limits.firstDeparture} max={limits.lastDeparture} />
        {problem("departure")}
      </div>
      <div className="search-field search-field--guests">
        <label htmlFor={`${id}-guests`}>Guests</label>
        <select {...field("guests")}>{Array.from({ length: most }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}</select>
      </div>
      <button type="submit" className="btn-primary-dark" disabled={busy}>{busy ? "Searching…" : "Search"}</button>
    </form>
  );
}
