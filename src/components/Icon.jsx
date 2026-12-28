import { BRAND_ICONS, UI_ICONS } from "../icons/paths";

/**
 * One icon, as large as the text around it. It is decoration: the text or the
 * control beside it carries the meaning.
 *
 * @param {{ name: string, className?: string }} props `name`: a key in icons/paths.js.
 */
export default function Icon({ name, className = "" }) {
  const brand = Object.hasOwn(BRAND_ICONS, name);
  const path = brand ? BRAND_ICONS[name] : UI_ICONS[name];
  if (!path) return null;
  return (
    <span className={`icon${className ? ` ${className}` : ""}`} data-icon={name} aria-hidden="true">
      <svg viewBox={brand ? "0 0 24 24" : "0 -960 960 960"} focusable="false"><path d={path} /></svg>
    </span>
  );
}
