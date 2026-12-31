import { useEffect, useRef, useState } from "react";
import { formatContactDate } from "../../lib/shared/contactTime.mjs";
import { addDays, toDayNumber } from "../../lib/shared/stayDates.mjs";
import { useOutsideClose } from "../lib/useOutsideClose";
import Icon from "./Icon";
import "./Picker.css";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthOf = (date) => `${date.slice(0, 7)}-01`;
const nextMonth = (month) => monthOf(addDays(month, 31));
const weekdayIndex = (date) => (toDayNumber(date) + 3) % 7; // 1 January 1970 was a Thursday
const monthName = (month) => new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(month));

function daysOf(month) {
  const days = [];
  for (let date = month; monthOf(date) === month; date = addDays(date, 1)) days.push(date);
  return days;
}

/**
 * One date from a calendar. Days before `first` and after `last` cannot be chosen.
 * Dates are plain "YYYY-MM-DD" text, so no time zone can move them.
 */
export default function DatePicker({ id, labelId, name, value, onChange, first, last, invalid, describedBy }) {
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(first);
  const root = useRef(null);
  const button = useRef(null);
  const grid = useRef(null);
  const keepFocus = useRef(false);
  const month = monthOf(focused);

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  };
  useOutsideClose(root, open, () => close(false));
  useEffect(() => {
    if (!open || !keepFocus.current) return;
    keepFocus.current = false;
    grid.current?.querySelector(`[data-date="${focused}"]`)?.focus();
  }, [open, focused]);

  const show = () => {
    keepFocus.current = true;
    setFocused(value && value >= first && value <= last ? value : first);
    setOpen(true);
  };
  const within = (date) => (date < first ? first : date > last ? last : date);
  const onKeyDown = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      return close();
    }
    const steps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, PageUp: -28, PageDown: 28 };
    if (!event.target.dataset?.date || !(event.key in steps)) return undefined;
    event.preventDefault();
    keepFocus.current = true;
    return setFocused(within(addDays(focused, steps[event.key])));
  };

  return (
    <div className="picker date-picker" ref={root} onKeyDown={open ? onKeyDown : undefined}>
      <button
        type="button" id={id} ref={button} className="picker-button" aria-haspopup="dialog" aria-expanded={open} aria-labelledby={`${labelId} ${id}-value`}
        aria-invalid={invalid ? true : undefined} aria-describedby={describedBy} onClick={() => (open ? close() : show())}
      >
        <span className={`picker-value${value ? "" : " picker-value--empty"}`} id={`${id}-value`}>{value ? formatContactDate(value) : "Choose a date"}</span>
        <Icon name="event_available" />
      </button>
      <input type="hidden" name={name} value={value ?? ""} />
      {open ? (
        <div className="date-panel" role="dialog" aria-label="Choose a date">
          <div className="date-head">
            <button type="button" aria-label="Previous month" disabled={month <= monthOf(first)} onClick={() => setFocused(within(monthOf(addDays(month, -1))))}><Icon name="chevron_left" /></button>
            <span aria-live="polite">{monthName(month)}</span>
            <button type="button" aria-label="Next month" disabled={month >= monthOf(last)} onClick={() => setFocused(within(nextMonth(month)))}><Icon name="chevron_right" /></button>
          </div>
          <div className="date-grid" ref={grid}>
            {WEEKDAYS.map((day) => <span key={day} aria-hidden="true">{day}</span>)}
            {daysOf(month).map((date, i) => (
              <button
                key={date} type="button" data-date={date} disabled={date < first || date > last} style={i === 0 ? { gridColumnStart: weekdayIndex(date) + 1 } : undefined}
                aria-label={formatContactDate(date)} aria-pressed={date === value} tabIndex={date === focused ? 0 : -1}
                onClick={() => { onChange(date); close(); }}
              >
                {Number(date.slice(8))}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
