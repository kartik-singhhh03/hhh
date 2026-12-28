import { useEffect, useRef, useState } from "react";

/**
 * Shows its content when it scrolls into view.
 * "rise": a heading comes up from behind an edge. "unveil": a photo is uncovered.
 *
 * Content is only ever hidden when <html> has the class "motion". index.html sets
 * it if the browser can do this and the visitor accepts motion.
 */
export default function Reveal({ as: Tag = "div", kind = "unveil", className = "", children, ...rest }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    if (!("IntersectionObserver" in window)) return setSeen(true);
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && entry.boundingClientRect.top > 0) return;
      setSeen(true);
      observer.disconnect();
    }, { rootMargin: "0px 0px -12% 0px" });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag ref={ref} className={`reveal-${kind}${seen ? " is-seen" : ""} ${className}`} {...rest}>
      <span className="reveal-inner">{children}</span>
    </Tag>
  );
}
