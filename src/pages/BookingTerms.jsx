import { Link } from "react-router-dom";
import GuestPage, { HomeChoices } from "../components/GuestPage";
import { BOOKING_TERMS } from "../content/guestPages";

export default function BookingTerms() {
  return (
    <GuestPage image="/image-17.webp" imageAlt="Dining table in front of an open kitchen" label="Guest Information" title="Booking Terms and Cancellation" intro="Where you find the terms of your reservation, and what to read before you book.">
      <section className="guest-section">
        <div className="container">
          <div className="guest-notice">
            <p><strong>This page is a guide, not the terms themselves.</strong></p>
            <p>The final booking terms are supplied during the Lodgify checkout or in your reservation agreement. Those are the terms that apply to your stay.</p>
          </div>
          <dl className="guest-terms">
            {BOOKING_TERMS.map(({ id, title, text }) => (
              <div key={id}><dt id={id}>{title}</dt><dd>{text}</dd></div>
            ))}
            <div>
              <dt id="security">Security deposit</dt>
              <dd>Please see our <Link to="/security-deposit">security deposit page</Link>.</dd>
            </div>
          </dl>
        </div>
      </section>
      <section className="guest-section guest-section--soft" aria-labelledby="see-terms-title">
        <div className="container">
          <h2 id="see-terms-title">See the Terms for Your Dates</h2>
          <p>Choose a home and your dates. The Lodgify checkout then shows the conditions of that stay before you complete anything.</p>
          <HomeChoices />
        </div>
      </section>
    </GuestPage>
  );
}
