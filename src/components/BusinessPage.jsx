import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { FEE_NOTICE, JOURNEY_NOTE, OWNER_JOURNEY } from "../content/ownerContent";
import { ownerLink } from "../content/enquiryLinks";
import EnquiryForm from "./EnquiryForm";
import Wave from "./Wave";
import "./GuestPage.css";

/** Frame of the owner and company pages, with the site's existing photo header. */
export default function BusinessPage({ label, title, intro, image, actions, children }) {
  const { hash } = useLocation();
  useEffect(() => {
    // This page loads after the browser looked for the section in the address.
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView?.();
  }, [hash]);

  return (
    <main className="guest-page business-page">
      <header className="page-hero">
        <div className="page-hero-bg" style={{ backgroundImage: `url('${image}')` }}></div>
        <div className="page-hero-overlay"></div>
        <div className="container">
          <span className="section-label">{label}</span>
          <h1><span>{title}</span></h1>
          <p>{intro}</p>
          {actions ? <div className="guest-actions">{actions}</div> : null}
        </div>
      </header>
      {children}
    </main>
  );
}

export function Section({ id, title, intro, soft = false, children }) {
  return (
    <section className={`guest-section${soft ? " guest-section--soft" : ""}`} id={id} aria-labelledby={`${id}-title`}>
      <div className="container">
        <h2 id={`${id}-title`}>{title}</h2>
        {intro ? <p className="section-intro">{intro}</p> : null}
        {children}
      </div>
    </section>
  );
}

export const CheckList = ({ items }) => <ul className="check-list">{items.map((item) => <li key={item}>{item}</li>)}</ul>;

export const DiscussLink = ({ className = "btn-primary-dark", service }) => <Link to={ownerLink(service)} className={className}>Discuss Your Property</Link>;
export const ServicesLink = ({ className = "btn-outline" }) => <Link to="/services" className={className}>Explore Our Services</Link>;

export function OwnerJourney({ soft }) {
  return (
    <Section id="owner-journey" title="How We Work With You" soft={soft}>
      <ol className="guest-steps guest-steps--six">
        {OWNER_JOURNEY.map((step) => <li key={step.title}><h3>{step.title}</h3><p>{step.text}</p></li>)}
      </ol>
      <p>{JOURNEY_NOTE}</p>
    </Section>
  );
}

export function FeeNotice() {
  return (
    <div className="guest-notice">
      <p>{FEE_NOTICE}</p>
      <p><Link to="/commission">About management fees and costs</Link></p>
    </div>
  );
}

export function OwnerEnquiry() {
  return (
    <Section id="enquiry" title="Discuss Your Property" intro="Tell us how to reach you, and a little about your property. The property details are optional, but they help us prepare." soft>
      <div className="enquiry-panel"><EnquiryForm kind="owner" /></div>
    </Section>
  );
}

export function PartnerEnquiry() {
  return (
    <Section id="enquiry" title="Talk to Us About Working Together" intro="Tell us about your business and what you have in mind." soft>
      <div className="enquiry-panel"><EnquiryForm kind="partner" /></div>
    </Section>
  );
}

/** Closing invitation of the pages that do not hold the form themselves. */
export function OwnerInvitation({ service, secondary = <ServicesLink className="btn-outline btn-outline--light" /> }) {
  return (
    <section className="guest-section invitation" aria-labelledby="next-step-title">
      <div className="container">
        <div>
          <Wave />
          <h2 id="next-step-title">Talk to Us About Your Property</h2>
          <p>Whether your property is new, furnished or already rented, we are happy to discuss what may be possible.</p>
        </div>
        <div className="guest-actions"><DiscussLink className="btn-primary" service={service} />{secondary}</div>
      </div>
    </section>
  );
}
