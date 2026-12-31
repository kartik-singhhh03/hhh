import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useOutsideClose } from "../lib/useOutsideClose";
import Icon from "./Icon";
import "./Picker.css";

const plain = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * A list with a search box, for choices that need more than a line of text.
 * Mouse, touch, keyboard and screen readers can all use it.
 *
 * @param {{ id: string, labelId: string, value: string, onChange: (value: string) => void, searchLabel: string, placeholder?: string,
 *   options: { value: string, label: string, note?: string, search?: string, mark?: React.ReactNode }[],
 *   shown?: React.ReactNode, empty?: string, name?: string, invalid?: boolean, describedBy?: string, className?: string }} props
 *   `shown`: what the closed control says, when that is not the option's own label.
 */
export default function Picker({ id, labelId, value, onChange, options, searchLabel, placeholder = "Please choose", shown, empty = "Nothing found.", name, invalid, describedBy, className = "" }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const root = useRef(null);
  const button = useRef(null);
  const input = useRef(null);
  const list = useRef(null);
  const listId = useId();
  const chosen = options.find((option) => option.value === value);

  const found = useMemo(() => {
    const words = plain(query).split(/\s+/).filter(Boolean);
    return options.filter(({ label, note = "", search = "" }) => words.every((word) => plain(`${label} ${note} ${search}`).includes(word)));
  }, [options, query]);

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  };
  useOutsideClose(root, open, () => close(false));

  const show = () => {
    setQuery("");
    setActive(Math.max(0, options.findIndex((option) => option.value === value)));
    setOpen(true);
  };
  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView?.({ block: "nearest" });
  }, [open, active]);

  const choose = (option) => {
    if (!option) return;
    onChange(option.value);
    close();
  };
  const onKeyDown = (event) => {
    const last = found.length - 1;
    const moves = { ArrowDown: Math.min(last, active + 1), ArrowUp: Math.max(0, active - 1), Home: 0, End: last };
    if (event.key in moves) setActive(moves[event.key]);
    else if (event.key === "Enter") choose(found[active]);
    else if (event.key === "Escape") close();
    else {
      if (event.key === "Tab") setOpen(false);
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <div className={`picker${open ? " picker--open" : ""}${className ? ` ${className}` : ""}`} ref={root}>
      <button
        type="button" id={id} ref={button} className="picker-button" aria-haspopup="listbox" aria-expanded={open} aria-labelledby={`${labelId} ${id}-value`}
        aria-invalid={invalid ? true : undefined} aria-describedby={describedBy} onClick={() => (open ? close() : show())}
        onKeyDown={(event) => {
          if (open || !["ArrowDown", "ArrowUp"].includes(event.key)) return;
          event.preventDefault();
          show();
        }}
      >
        <span className={`picker-value${chosen ? "" : " picker-value--empty"}`} id={`${id}-value`}>
          {shown ?? (chosen ? <><span>{chosen.label}</span>{chosen.note ? <small>{chosen.note}</small> : null}</> : placeholder)}
        </span>
        <Icon name="keyboard_arrow_down" />
      </button>
      {name ? <input type="hidden" name={name} value={value ?? ""} /> : null}
      {open ? (
        <div className="picker-panel">
          <input
            ref={input} type="text" role="combobox" className="picker-search" aria-label={searchLabel} placeholder={searchLabel} autoComplete="off" spellCheck={false}
            aria-expanded="true" aria-controls={listId} aria-autocomplete="list" aria-activedescendant={found.length > 0 ? `${listId}-${active}` : undefined}
            value={query} onChange={(event) => { setQuery(event.target.value); setActive(0); }} onKeyDown={onKeyDown}
          />
          <ul id={listId} role="listbox" aria-label={searchLabel} ref={list} tabIndex={-1}>
            {found.map((option, i) => (
              <li
                key={option.value} id={`${listId}-${i}`} role="option" aria-selected={option.value === value} data-active={i === active || undefined}
                onClick={() => choose(option)} onMouseMove={() => i !== active && setActive(i)}
              >
                {option.mark}
                <span><span>{option.label}</span>{option.note ? <small>{option.note}</small> : null}</span>
              </li>
            ))}
          </ul>
          <p className="picker-empty" role="status">{found.length === 0 ? empty : ""}</p>
        </div>
      ) : null}
    </div>
  );
}
