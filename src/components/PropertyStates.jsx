import { formatStartingPrice, PRICE_UNAVAILABLE } from "../lib/propertyDisplay";
import Icon from "./Icon";
import "./PropertyStates.css";

/** Price text for cards and headers. Never shows a number that is not confirmed. */
export function PriceLabel({ price }) {
  const text = formatStartingPrice(price);
  if (!text) return <div className="price price--unavailable">{PRICE_UNAVAILABLE}</div>;
  return (
    <>
      <div className="price">{text}</div>
      <div className="per">/ night</div>
    </>
  );
}

export function PhotoMissing() {
  return (
    <div className="property-photo-missing">
      <Icon name="photo_library" />
      Photos coming soon
    </div>
  );
}

export function PropertyCardSkeleton() {
  return (
    <div className="property-grid" role="status" aria-busy="true" aria-label="Loading properties">
      {[0, 1, 2].map((i) => (
        <div className="property-wrap" aria-busy="true" key={i}>
          <div className="property-skeleton property-skeleton--image" />
          <div className="property-skeleton property-skeleton--title" />
          <div className="property-skeleton property-skeleton--facts" />
        </div>
      ))}
    </div>
  );
}

export function PropertiesEmpty() {
  return (
    <div className="property-message" role="status">
      <h3>New homes are on the way</h3>
      <p>There are no holiday homes to show right now. Please check back soon.</p>
    </div>
  );
}

export function PropertiesError({ onRetry }) {
  return (
    <div className="property-message" role="alert">
      <h3>We couldn&apos;t load this information</h3>
      <p>Property details are temporarily unavailable. Please try again in a moment.</p>
      <button type="button" className="btn-primary-dark" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}

export function StaleNote() {
  return (
    <p className="property-stale-note" role="status">
      Live prices are temporarily unavailable.
    </p>
  );
}
