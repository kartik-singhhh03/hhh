import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { getApprovedBusinessValue } from "../config/business";
import { useProperties } from "../context/PropertiesProvider";
import { publicTitle } from "../lib/propertyDisplay";
import { buildWhatsAppUrl, greetingFor } from "../lib/whatsapp";
import Icon from "./Icon";
import "./WhatsAppButton.css";

/* The button never lies on these, not even while the page moves. */
const KEEP_CLEAR = ".stay-quote, .enquiry-form, .pd-mobile-bar, form";
const CONTROLS = "a, button, input, select, textarea, label, summary";
const SETTLED_MS = 160;
const LARGE_PHOTO = 160; // pixels in height

/** Whether something lies under the button. A large photo that can be tapped does not count. */
function liesOn(spot, selector) {
  const { left, top, width, height } = spot.getBoundingClientRect();
  const steps = [0, 0.5, 1];
  return steps.some((i) => steps.some((j) => {
    const below = document.elementsFromPoint(left + width * i, top + height * j).find((element) => !spot.contains(element));
    const found = below?.closest(selector);
    return Boolean(found) && (found.matches(KEEP_CLEAR) || found.getBoundingClientRect().height <= LARGE_PHOTO);
  }));
}

function FloatingLink({ href }) {
  const spot = useRef(null);
  const [aside, setAside] = useState(false);
  const { pathname } = useLocation();

  // Steps aside for the calendar, forms and any control that comes to rest under it.
  useEffect(() => {
    if (!document.elementsFromPoint) return undefined;
    let timer;
    let frame = 0;
    const update = (selector) => {
      // Whoever has reached it with the keyboard must not lose it.
      if (spot.current) setAside(!spot.current.contains(document.activeElement) && liesOn(spot.current, selector));
    };
    const settle = () => {
      clearTimeout(timer);
      timer = setTimeout(() => update(`${KEEP_CLEAR}, ${CONTROLS}`), SETTLED_MS);
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        update(KEEP_CLEAR);
      });
      settle();
    };
    const onClick = () => { // a menu, answer or calendar may have changed the page
      clearTimeout(timer);
      timer = setTimeout(settle, 400);
    };
    settle();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", settle);
    document.addEventListener("click", onClick);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", settle);
      document.removeEventListener("click", onClick);
    };
  }, [pathname]);

  return (
    <aside className={`whatsapp${aside ? " whatsapp--aside" : ""}`} ref={spot} aria-label="WhatsApp">
      <a href={href} target="_blank" rel="noopener noreferrer" aria-label="Chat with Holiday Home Host on WhatsApp (opens in a new tab)">
        <span className="whatsapp-label" aria-hidden="true">Chat with us</span>
        <Icon name="whatsapp" />
      </a>
    </aside>
  );
}

/**
 * The floating WhatsApp button. It exists only when the client has confirmed the
 * number (`whatsappNumber` in config/business.js).
 */
export default function WhatsAppButton() {
  const { pathname } = useLocation();
  const { properties } = useProperties();
  const home = properties.find((property) => pathname === `/property/${property.id}`);
  const href = buildWhatsAppUrl(getApprovedBusinessValue("whatsappNumber"), greetingFor(pathname, home && publicTitle(home)));
  return href ? <FloatingLink href={href} /> : null;
}
