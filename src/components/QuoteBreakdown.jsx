import { formatAed } from "../../lib/shared/money.mjs";
import "./StayQuote.css";

const LABELS = {
  accommodation: "Accommodation",
  discount: "Discount",
  cleaningFee: "Cleaning fee",
  otherFees: "Other fees",
  touristTax: "Tourist tax",
  destinationFee: "Destination fee",
  otherTaxes: "Other taxes",
};

const count = (number, word) => `${number} ${word}${number === 1 ? "" : "s"}`;

/** Shows a quote from /api/quote as it is. It adds, removes and calculates nothing. */
export default function QuoteBreakdown({ quote }) {
  // A line without a known label must not silently disappear from the sum.
  const lines = quote.breakdown?.every((line) => LABELS[line.type]) ? quote.breakdown : null;
  return (
    <div className="quote-breakdown">
      {lines ? (
        <dl className="quote-lines">
          {lines.map((line) => (
            <div className="quote-line" key={line.type}>
              <dt>{LABELS[line.type]}</dt>
              <dd>{formatAed(line.amountFils)}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="quote-note">A detailed breakdown is not available for this stay.</p>
      )}
      <div className="quote-total">
        <span>Total for {count(quote.nights, "night")}, {count(quote.guests, "guest")}</span>
        <strong>{formatAed(quote.totalFils)}</strong>
      </div>
    </div>
  );
}
