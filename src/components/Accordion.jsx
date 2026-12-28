import { useState } from "react";
import { Link } from "react-router-dom";
import "./Accordion.css";

export function AnswerContent({ text, list, links }) {
  return (
    <>
      {text ? <p>{text}</p> : null}
      {list?.length ? <ul>{list.map((item) => <li key={item}>{item}</li>)}</ul> : null}
      {links?.length ? (
        <ul className="guest-links">{links.map((link) => <li key={link.to}><Link to={link.to}>{link.label}</Link></li>)}</ul>
      ) : null}
    </>
  );
}

/**
 * Questions that open and close. Each question is a real button inside a heading,
 * so keyboards and screen readers need nothing special. Several can stay open.
 *
 * @param {{ items: { id: string, title: string, content: object }[] }} props
 */
export default function Accordion({ items }) {
  const [open, setOpen] = useState(() => new Set());
  const toggle = (id) =>
    setOpen((previous) => {
      const next = new Set(previous);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <div className="accordion">
      {items.map(({ id, title, content }) => (
        <div className="accordion-item" key={id}>
          <h3>
            <button type="button" id={`q-${id}`} aria-expanded={open.has(id)} aria-controls={`a-${id}`} onClick={() => toggle(id)}>
              {title}
              <span className="accordion-sign" aria-hidden="true">{open.has(id) ? "−" : "+"}</span>
            </button>
          </h3>
          <div id={`a-${id}`} role="region" aria-labelledby={`q-${id}`} hidden={!open.has(id)} className="accordion-answer">
            <AnswerContent {...content} />
          </div>
        </div>
      ))}
    </div>
  );
}
