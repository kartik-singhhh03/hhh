import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { getApprovedBusinessValue } from "../config/business";
import { buildWhatsAppUrl, WHATSAPP_GREETING } from "../lib/whatsapp";
import Icon from "./Icon";
import "./WhatsAppButton.css";

/* The button never lies on these, not even while the page moves. */
const KEEP_CLEAR = ".stay-quote, .enquiry-form, .pd-mobile-bar, form";
const CONTROLS = "a, button, input, select, textarea, label, summary";
const SETTLED_MS = 160;
const LARGE_PHOTO = 120; // pixels in height
const LIFTS = [0, 72, 144]; // pixels upwards, tried in this order

/** Whether something lies under the button when it is lifted that far. A large photo that can be tapped does not count. */
function liesOn(spot, selector, lift) {
  const { left, top, width, height } = spot.getBoundingClientRect();
  const steps = [0, 0.5, 1];
  return steps.some((i) => steps.some((j) => {
    const below = document.elementsFromPoint(left + width * i, top - lift + height * j).find((element) => !spot.contains(element));
    const found = below?.closest(selector);
    return Boolean(found) && (found.closest(KEEP_CLEAR) !== null || found.getBoundingClientRect().height <= LARGE_PHOTO);
  }));
}

function FloatingLink({ href }) {
  const spot = useRef(null);
  const [aside, setAside] = useState(false);
  const [lift, setLift] = useState(0);
  const liftNow = useRef(0);
  const { pathname } = useLocation();

  // Moves up when a control comes to rest under it, and steps aside when there is no free place.
  useEffect(() => {
    if (!document.elementsFromPoint) return undefined;
    let timer;
    let frame = 0;
    // Whoever has reached it with the keyboard must not lose it.
    const inUse = () => !spot.current || spot.current.contains(document.activeElement);
    const place = () => {
      if (inUse()) return setAside(false);
      const free = LIFTS.find((height) => !liesOn(spot.current, `${KEEP_CLEAR}, ${CONTROLS}`, height));
      if (free !== undefined) setLift(liftNow.current = free);
      return setAside(free === undefined);
    };
    const settle = () => {
      clearTimeout(timer);
      timer = setTimeout(place, SETTLED_MS);
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        setAside(!inUse() && liesOn(spot.current, KEEP_CLEAR, liftNow.current));
      });
      settle();
    };
    const onClick = () => { // a menu, answer or calendar may have changed the page
      clearTimeout(timer);
      timer = setTimeout(settle, 400);
    };
    settle();
    // Homes, prices and the price bar arrive after the page, and the bar moves the button.
    const box = spot.current;
    const content = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(settle);
    content?.observe(box.parentElement);
    box.addEventListener("transitionend", settle);
    box.addEventListener("animationend", settle); // the entrance
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", settle);
    document.addEventListener("click", onClick);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      content?.disconnect();
      box.removeEventListener("transitionend", settle);
      box.removeEventListener("animationend", settle);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", settle);
      document.removeEventListener("click", onClick);
    };
  }, [pathname]);

  return (
    <aside className={`whatsapp${aside ? " whatsapp--aside" : ""}`} ref={spot} style={{ "--lift": `${-lift}px` }} aria-label="WhatsApp">
      <a href={href} target="_blank" rel="noopener noreferrer" aria-label="Chat with us on WhatsApp">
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
  const href = buildWhatsAppUrl(getApprovedBusinessValue("whatsappNumber"), WHATSAPP_GREETING);
  return href ? <FloatingLink href={href} /> : null;
}
