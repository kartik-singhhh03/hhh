import { Link } from "react-router-dom";
import ContactDetails from "../components/ContactDetails";
import EnquiryForm from "../components/EnquiryForm";
import "../components/GuestPage.css";
import "./Contact.css";

export default function Contact() {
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
            <div className="contact-page-details">
              <h2>Contact Details</h2>
              <ContactDetails />
              <p className="contact-page-details-desc">
                Do you own a property? <Link to="/property-owners#enquiry">Use the owner enquiry form</Link>. Are you a guest?{" "}
                <Link to="/guest-faq">Read the guest FAQ</Link> first.
              </p>
            </div>
            <div className="contact-page-form-wrap">
              <h2>Send Us a Message</h2>
              <EnquiryForm kind="contact" />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
