import { Link } from "react-router-dom";
import { formatPhone, getApprovedBusinessValue } from "../config/business";

const PHONE = getApprovedBusinessValue("publicPhone");

/** The last section of the homepage: one clear step for guests, one for owners. */
export default function Contact() {
  return (
    <section className="contact-section" id="contact" aria-label="Next step">
      <div className="next-step">
        <div className="next-step-half">
          <img src="/pacific-apt-4.webp" alt="" loading="lazy" decoding="async" width={1600} height={1201} />
          <div>
            <h2>Planning a stay?</h2>
            <p>Compare our homes and check your dates. You finish your booking on Lodgify, our booking platform.</p>
            <Link to="/#property" className="btn-primary">See our holiday homes</Link>
          </div>
        </div>
        <div className="next-step-half">
          <img src="/image-16.webp" alt="" loading="lazy" decoding="async" width={1280} height={902} />
          <div>
            <h2>Own a property?</h2>
            <p>Tell us about it, and we will talk through what may be possible and which support you need.</p>
            <Link to="/property-owners#enquiry" className="btn-outline btn-outline--light">Discuss Your Property</Link>
          </div>
        </div>
      </div>
      <p className="next-step-contact">
        Prefer to talk? Call <a href={`tel:${PHONE}`}>{formatPhone(PHONE)}</a> or <Link to="/contact#enquiry">send us an enquiry</Link>.
      </p>
    </section>
  );
}
