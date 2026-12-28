import { photoAlt } from "../lib/propertyDisplay";

const WIDTHS = [480, 800, 1200, 1600];

/** Lodgify's own image server delivers the same photo in a smaller size. */
function resized(url, width) {
  const address = new URL(url);
  if (address.hostname !== "l.icdbcdn.com") return url;
  address.searchParams.set("w", width);
  return address.href;
}

/**
 * One photo of a home in a size that fits the screen.
 *
 * @param {{ property: object, index: number, sizes: string, eager?: boolean }} props
 *   `sizes`: how wide the photo appears. `eager`: visible at once, so load it first.
 *   `alt`: "" where the text beside the photo already says the same.
 */
export default function Photo({ property, index, sizes, eager = false, ...rest }) {
  const photo = property.photos[index];
  return (
    <img
      src={resized(photo.url, 1600)} srcSet={WIDTHS.map((width) => `${resized(photo.url, width)} ${width}w`).join(", ")} sizes={sizes}
      alt={photoAlt(property, photo, index)} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} decoding="async" {...rest}
    />
  );
}
