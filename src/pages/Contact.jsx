import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import ContactDetails from "../components/ContactDetails";
import EnquiryForm from "../components/EnquiryForm";
import { contactLink, ownerLink, partnerLink } from "../content/enquiryLinks";
import "../components/GuestPage.css";
import "./Contact.css";

export default function Contact() {
  const { hash } = useLocation();
  useEffect(() => {
    // This page loads after the browser looked for the section in the address.
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView?.();
  }, [hash]);

  return (
    <main className="contact-page">
      <header className="guest-hero">
        <div className="container">
          <div>
            <h1>Contact Holiday Home Host</h1>
            <p>Questions about a stay, your property or working together? We are happy to help.</p>
          </div>
        </div>
        <img className="guest-hero-photo" src="/image-12.webp" alt="Bright living and dining area in a holiday apartment" />
      </header>

      <section className="guest-section">
        <div className="container">
          <div className="contact-page-grid">
            <div className="contact-page-form-wrap" id="enquiry">
              <h2>Send Us an Enquiry</h2>
              <p>Tell us how to reach you and which home you have in mind. If you are not sure yet, that is fine too.</p>
              <EnquiryForm kind="contact" />
            </div>
            <aside className="contact-page-details" aria-label="Other ways to reach us">
              <h2>Contact Details</h2>
              <ContactDetails />
              <h3>Something more specific?</h3>
              <ul>
                <li><Link to={contactLink("reservation")}>I already have a reservation</Link></li>
                <li><Link to={ownerLink()}>I own a property</Link></li>
                <li><Link to={partnerLink()}>I would like to work with you</Link></li>
                <li><Link to="/guest-faq">Read the guest FAQ</Link></li>
              </ul>
            </aside>
          </div>
        </div>
      </section>
    </main>
  );
}
