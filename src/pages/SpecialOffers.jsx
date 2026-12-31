import { Link } from "react-router-dom";
import { contactLink } from "../content/enquiryLinks";
import GuestPage, { HomeChoices } from "../components/GuestPage";

/* No discount is named here: Lodgify applies what is valid when it prices a stay. */
export default function SpecialOffers() {
  return (
    <GuestPage image="/pacific-apt-2.webp" imageAlt="Living room with a sofa and a view of the sea" label="Longer Stays" title="Special Offers and Monthly Stays" intro="Planning an extended stay? Select your dates to view the latest available rates and applicable offers.">
      <section className="guest-section" aria-labelledby="offers-title">
        <div className="container">
          <h2 id="offers-title">See the Rate for Your Dates</h2>
          <p>If an offer applies to your stay, the price check includes it and shows it as a separate line. You do not need to ask for it.</p>
          <HomeChoices />
        </div>
      </section>
      <section className="guest-section guest-section--soft" aria-labelledby="monthly-title">
        <div className="container">
          <h2 id="monthly-title">Staying for a Month or Longer?</h2>
          <p>Tell us your dates, the number of guests and what you need. Our team will tell you what is possible.</p>
          <div className="guest-actions"><Link to={contactLink("offers")} className="btn-primary-dark">Ask about a longer stay</Link></div>
        </div>
      </section>
    </GuestPage>
  );
}
