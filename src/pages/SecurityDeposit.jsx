import { Link } from "react-router-dom";
import GuestPage from "../components/GuestPage";
import { SECURITY_MESSAGE } from "../content/guestFaq";

/* Amounts, dates and procedures wait for the owner's approval. Do not add them. */
export default function SecurityDeposit() {
  return (
    <GuestPage image="/image-16.webp" imageAlt="Living room with a sofa and long curtains" label="Guest Information" title="Security Deposit" intro="How you learn about any security requirement for your reservation.">
      <section className="guest-section">
        <div className="container">
          <div className="guest-notice"><p>{SECURITY_MESSAGE}</p></div>
          <dl className="guest-terms">
            <div><dt>Before you book</dt><dd>Read the terms shown in the Lodgify checkout. They tell you whether a requirement applies to your stay.</dd></div>
            <div><dt>Your price on this website</dt><dd>The price check shows the total for your accommodation and its listed charges. A security requirement, if there is one, is separate from that total.</dd></div>
            <div><dt>If something is damaged or missing</dt><dd>Tell our team as soon as you notice it. We will explain the next step for your reservation.</dd></div>
            <div><dt>Questions</dt><dd>If anything is unclear, please <Link to="/contact">contact our team</Link> before you complete your booking.</dd></div>
          </dl>
        </div>
      </section>
    </GuestPage>
  );
}
