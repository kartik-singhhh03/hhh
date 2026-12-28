import { useEffect, useRef } from "react";
import { publicTitle } from "../lib/propertyDisplay";
import Photo from "./Photo";
import Icon from "./Icon";

/**
 * Full-screen photo viewer. Arrow keys change the photo, Escape closes it, and the
 * keyboard stays inside until then.
 *
 * @param {{ items: { property: object, index: number }[], current: number,
 *   onChange: (index: number) => void, onClose: () => void }} props
 */
export default function Lightbox({ items, current, onChange, onClose }) {
  const dialog = useRef(null);
  const latest = useRef(null);
  const touch = useRef(null);
  const move = (step) => onChange((current + step + items.length) % items.length);
  latest.current = { move, onClose };

  useEffect(() => {
    const opener = document.activeElement;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    dialog.current.querySelector("button").focus();

    const onKeyDown = (event) => {
      if (event.key === "Escape") latest.current.onClose();
      else if (event.key === "ArrowLeft") latest.current.move(-1);
      else if (event.key === "ArrowRight") latest.current.move(1);
      else if (event.key === "Tab") {
        const buttons = [...dialog.current.querySelectorAll("button")];
        const next = buttons.indexOf(document.activeElement) + (event.shiftKey ? -1 : 1);
        event.preventDefault();
        buttons[(next + buttons.length) % buttons.length].focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, []);

  // One finger, clearly sideways. Two fingers zoom, and a vertical drag does nothing.
  const onTouchStart = ({ touches }) => { touch.current = touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null; };
  const onTouchEnd = ({ changedTouches }) => {
    const from = touch.current;
    touch.current = null;
    if (!from || items.length < 2 || (window.visualViewport?.scale ?? 1) > 1.05) return;
    const x = changedTouches[0].clientX - from.x;
    const y = changedTouches[0].clientY - from.y;
    if (Math.abs(x) > 48 && Math.abs(x) > Math.abs(y) * 1.5) move(x < 0 ? 1 : -1);
  };

  const { property, index } = items[current];
  const caption = property.photos[index].caption;
  return (
    <div className="lightbox pd-lightbox" ref={dialog} role="dialog" aria-modal="true" aria-label={`Photos: ${publicTitle(property)}`}>
      <div className="lightbox-bar">
        <p aria-live="polite">
          <span className="pd-lb-counter">{current + 1} / {items.length}</span>
          {caption ? ` ${caption}` : null}
        </p>
        <button type="button" aria-label="Close photos" onClick={onClose}><Icon name="close" /></button>
      </div>
      <div className="lightbox-stage" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
        <Photo key={`${property.id}-${index}`} property={property} index={index} sizes="100vw" eager id="lightboxImg" />
      </div>
      {items.length > 1 ? (
        <>
          <button type="button" className="lightbox-nav lightbox-prev" aria-label="Previous image" onClick={() => move(-1)}><Icon name="chevron_left" /></button>
          <button type="button" className="lightbox-nav lightbox-next" aria-label="Next image" onClick={() => move(1)}><Icon name="chevron_right" /></button>
        </>
      ) : null}
    </div>
  );
}
