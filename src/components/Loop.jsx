import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";

/**
 * A row that moves sideways without an end: its content is there twice, and the
 * row moves by exactly one of the two. Decoration, so screen readers skip it.
 * `photos`: the row holds photos. It stops under the pointer, with its button, and for visitors who avoid motion.
 */
export default function Loop({ className, seconds, photos = false, children }) {
  const [paused, setPaused] = useState(false);
  const [near, setNear] = useState(!photos);
  const row = useRef(null);

  // Photos in a moving row cannot load one by one, so all wait until the row is near.
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return setNear(true);
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: "700px 0px" });
    observer.observe(row.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div className={`loop ${className}${paused ? " is-paused" : ""}`} ref={row}>
      <div className="loop-track" style={{ animationDuration: `${seconds}s` }} aria-hidden="true">
        {near ? <><div className="loop-half">{children}</div><div className="loop-half">{children}</div></> : null}
      </div>
      <button type="button" className="loop-pause" aria-pressed={paused} aria-label="Pause moving row" onClick={() => setPaused(!paused)}>
        <Icon name={paused ? "play_arrow" : "pause"} />
      </button>
    </div>
  );
}
