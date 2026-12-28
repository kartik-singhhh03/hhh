import { useEffect, useMemo, useRef, useState } from "react";
import { addDays, toDayNumber } from "../../lib/shared/stayDates.mjs";
import { findStayProblem, listDepartures } from "../../lib/shared/stayRules.mjs";
import "./AvailabilityCalendar.css";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
// Dates are formatted as UTC, so the visitor's time zone cannot shift them.
const format = (options) => {
  const formatter = new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" });
  return (date) => formatter.format(toDayNumber(date) * 86_400_000);
};
const monthName = format({ month: "long", year: "numeric" });
const longDate = format({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
export const shortDate = format({ day: "numeric", month: "short", year: "numeric" });

const monthOf = (date) => `${date.slice(0, 7)}-01`;
const nextMonth = (month) => monthOf(addDays(month, 31));
const previousMonth = (month) => monthOf(addDays(month, -1));
const weekdayIndex = (date) => (toDayNumber(date) + 3) % 7; // 1 January 1970 was a Thursday

function daysOf(month) {
  const days = [];
  for (let date = month; monthOf(date) === month; date = addDays(date, 1)) days.push(date);
  return days;
}

/** What a date means right now, and whether it can be chosen. */
function describeDay({ date, calendar, dayByDate, arrival, departure, departures }) {
  const choosingDeparture = arrival && !departure;
  const day = dayByDate.get(date);
  if (date === arrival) return { kind: "arrival", text: "arrival date selected", can: true };
  if (date === departure) return { kind: "departure", text: "departure date selected", can: day?.checkIn === true };
  const inStay = Boolean(departure) && date > arrival && date < departure;

  if (choosingDeparture && date > arrival) {
    if (departures.has(date)) return { kind: "open", text: "available for departure", can: true };
    return { ...blocked(day, date, calendar), problem: findStayProblem(calendar, dayByDate, arrival, date) };
  }
  if (day?.checkIn) return { kind: inStay ? "stay" : "open", text: inStay ? "in your stay" : "available for arrival", can: true };
  return { ...blocked(day, date, calendar), ...(inStay && { kind: "stay", text: "in your stay" }), problem: { code: day?.available ? "CHECK_IN_NOT_ALLOWED" : "DATES_UNAVAILABLE" } };
}

function blocked(day, date, calendar) {
  if (date < calendar.firstArrival || date > calendar.lastDeparture) return { kind: "outside", text: "not bookable", can: false };
  if (day?.available) return { kind: "restricted", text: "available, but not for this choice", can: false };
  return { kind: "taken", text: "unavailable", can: false };
}

/**
 * One property's calendar. The first choice is the arrival, the second the
 * departure. Only choices that make a valid stay are accepted.
 *
 * @param {{ calendar: object, dayByDate: Map, arrival: string, departure: string,
 *   onSelect: (stay: { arrival: string, departure: string }) => void, onProblem: (problem: object | null) => void }} props
 */
export default function AvailabilityCalendar({ calendar, dayByDate, arrival, departure, onSelect, onProblem }) {
  const first = calendar.days[0].date;
  const firstMonth = monthOf(first);
  const lastMonth = monthOf(calendar.lastDeparture);
  const [month, setMonth] = useState(() => monthOf((arrival <= calendar.lastDeparture && arrival) || calendar.days.find((d) => d.checkIn)?.date || first));
  const [focused, setFocused] = useState(null);
  const grid = useRef(null);
  const moveFocus = useRef(false);

  const departures = useMemo(
    () => new Set(arrival && !departure ? listDepartures(calendar, dayByDate, arrival) : []),
    [calendar, dayByDate, arrival, departure],
  );

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    grid.current?.querySelector(`[data-date="${focused}"]`)?.focus();
  }, [focused, month]);

  const choose = (date, state) => {
    if (!state.can) return onProblem(state.problem);
    onProblem(null);
    if (date === arrival) return onSelect({ arrival: "", departure: "" });
    if (arrival && !departure && date > arrival) return onSelect({ arrival, departure: date });
    return onSelect({ arrival: date, departure: "" });
  };

  const onKeyDown = (event) => {
    const steps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    const from = event.target.dataset?.date;
    if (!from || !(event.key in steps)) return;
    event.preventDefault();
    const date = addDays(from, steps[event.key]);
    if (date < first || date > calendar.lastDeparture) return;
    moveFocus.current = true;
    setFocused(date);
    // The second month may be hidden on a small screen, so show the date's own.
    if (monthOf(date) !== month) setMonth(monthOf(date));
  };

  const second = nextMonth(month);
  const months = second <= lastMonth ? [month, second] : [month];
  const visible = (date) => date && months.includes(monthOf(date));
  // Exactly one date can be reached with Tab. The arrow keys move from there.
  const tabStop = [focused, arrival, calendar.days.find((d) => d.checkIn && visible(d.date))?.date, month < first ? first : month].find(visible);

  return (
    <div className="calendar">
      <div className="calendar-nav">
        <button type="button" aria-label="Previous month" disabled={month <= firstMonth} onClick={() => setMonth(previousMonth(month))}>‹</button>
        <button type="button" aria-label="Next month" disabled={month >= lastMonth} onClick={() => setMonth(second)}>›</button>
      </div>
      <div className="calendar-months" ref={grid} onKeyDown={onKeyDown}>
        {months.map((shown) => (
          <div className="calendar-month" key={shown} role="group" aria-label={monthName(shown)}>
            <div className="calendar-title" aria-hidden="true">{monthName(shown)}</div>
            <div className="calendar-grid">
              {WEEKDAYS.map((name) => <span className="calendar-weekday" key={name} aria-hidden="true">{name}</span>)}
              {daysOf(shown).map((date, i) => {
                const state = describeDay({ date, calendar, dayByDate, arrival, departure, departures });
                return (
                  <button
                    key={date} type="button" data-date={date} className={`calendar-day calendar-day--${state.kind}`}
                    style={i === 0 ? { gridColumnStart: weekdayIndex(date) + 1 } : undefined}
                    aria-label={`${longDate(date)}, ${state.text}`} aria-disabled={!state.can}
                    aria-pressed={date === arrival || date === departure} tabIndex={date === tabStop ? 0 : -1}
                    onClick={() => { setFocused(date); choose(date, state); }}
                  >
                    {Number(date.slice(8))}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <ul className="calendar-legend" aria-hidden="true">
        <li><span className="calendar-day--open" />Available</li>
        <li><span className="calendar-day--restricted" />Not for this choice</li>
        <li><span className="calendar-day--taken" />Unavailable</li>
        <li><span className="calendar-day--arrival" />Your dates</li>
      </ul>
    </div>
  );
}
