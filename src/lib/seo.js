import { getPropertyRoutePath, publicTitle } from "./propertyDisplay";
import { truncateDescription } from "./stripHtml";

/** The official address, without www. Also in index.html, public/robots.txt and public/sitemap.xml. */
export const SITE_ORIGIN = "https://holidayhomehost.ae";
const SITE_NAME = "Holiday Home Host";

export function toAbsoluteUrl(path) {
  if (!path) return `${SITE_ORIGIN}/image-3.webp`;
  if (/^https?:\/\//i.test(path)) return path;
  return `${SITE_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
}

export function buildPropertySeo(property) {
  const name = publicTitle(property);
  const place = property.generalLocation ?? "Ras Al Khaimah, United Arab Emirates";
  const text = (property.intro ?? "").replace(/\s+/g, " ").trim();
  return {
    title: `${name} | ${SITE_NAME}`,
    description: truncateDescription(text || `${name}, a holiday home in ${place}, managed by ${SITE_NAME}.`, 160),
    canonical: `${SITE_ORIGIN}${getPropertyRoutePath(property)}`,
    image: property.photos[0]?.url ?? toAbsoluteUrl(null),
  };
}

/** While a property loads, or when there is none to describe. */
export function buildMissingPropertySeo(notFound) {
  return {
    title: `${notFound ? "Property Not Found" : "Holiday Home"} | ${SITE_NAME}`,
    description: `Holiday homes in Ras Al Khaimah, managed by ${SITE_NAME}.`,
    canonical: notFound ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${window.location.pathname}`,
    index: !notFound,
    image: toAbsoluteUrl(null),
  };
}

function ensureMeta(selector, createFn) {
  let tag = document.head.querySelector(selector);
  if (!tag) {
    tag = createFn();
    document.head.appendChild(tag);
  }
  return tag;
}

function setMeta(name, content, property = false) {
  const selector = property
    ? `meta[property="${name}"]`
    : `meta[name="${name}"]`;
  const tag = ensureMeta(selector, () => {
    const el = document.createElement("meta");
    el.setAttribute(property ? "property" : "name", name);
    return el;
  });
  tag.setAttribute("content", content);
}

export function applySeo({ title, description, canonical, image, index = true }) {
  document.title = title;
  // Unknown addresses answer with the same page file, so only this keeps them out of search results.
  setMeta("robots", index ? "index, follow" : "noindex");
  setMeta("description", description);
  setMeta("og:title", title, true);
  setMeta("og:description", description, true);
  setMeta("og:url", canonical, true);
  setMeta("og:image", image, true);
  setMeta("og:type", "website", true);
  setMeta("twitter:card", "summary_large_image");
  setMeta("twitter:title", title);
  setMeta("twitter:description", description);
  setMeta("twitter:image", image);

  const canonicalTag = ensureMeta('link[rel="canonical"]', () => {
    const el = document.createElement("link");
    el.setAttribute("rel", "canonical");
    return el;
  });
  canonicalTag.setAttribute("href", canonical);
}
