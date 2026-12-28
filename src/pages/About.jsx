import { Link } from "react-router-dom";
import BusinessPage, { DiscussLink, Section } from "../components/BusinessPage";
import { getApprovedBusinessValue } from "../config/business";

const LEGAL_NAME = getApprovedBusinessValue("legalName");
const FOUNDER = getApprovedBusinessValue("founderName");
const FOUNDER_PHOTO = getApprovedBusinessValue("founderPhotograph"); // shown only after approval

const PRINCIPLES = [
  { title: "Clear agreements", text: "Scope, costs and responsibilities are discussed before work starts." },
  { title: "Care for the property", text: "A holiday home is someone’s asset. We document its condition and follow up on problems." },
  { title: "Honest information", text: "Guests see live availability and prices. Owners hear about problems as well as results." },
  { title: "Respect for the place", text: "We follow the rules that apply to holiday homes and to the communities they are part of." },
];

/* Years of experience, team profiles, numbers and a founder biography wait for approval. */
export default function About() {
  return (
    <BusinessPage
      label="About Us" title="About Holiday Home Host" image="/image-7.webp"
      intro="A holiday home management company focused on Ras Al Khaimah."
      actions={<><Link to="/#property" className="btn-primary">See our holiday homes</Link><Link to="/property-owners" className="btn-outline btn-outline--light">For property owners</Link></>}
    >
      <section className="guest-section" id="who-we-are" aria-labelledby="who-we-are-title">
        <div className="container company-split">
          <div>
            <h2 id="who-we-are-title">Who We Are</h2>
            <p>{LEGAL_NAME} manages holiday homes in Ras Al Khaimah, United Arab Emirates.</p>
            <p>We work for two groups of people: guests who are looking for a place to stay, and owners who want their property looked after. Both depend on the same thing, a home that is well prepared and well run.</p>
          </div>
          <img className="company-photo" src="/image-12.webp" alt="Bright living and dining area in a holiday apartment" width={1280} height={946} loading="lazy" />
        </div>
      </section>
      <Section id="approach" title="How We Manage Holiday Homes" soft>
        <ul className="guest-cards">{PRINCIPLES.map(({ title, text }) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ul>
      </Section>
      <section className="guest-section" aria-label="Who we support">
        <div className="container company-pair">
          <div id="for-owners">
            <h2>How We Support Property Owners</h2>
            <p>We offer holiday home management, post-handover services, performance follow-up and reporting. You choose the support you need, and we agree the scope with you.</p>
            <div className="guest-actions"><DiscussLink /><Link to="/services" className="btn-outline">Explore Our Services</Link></div>
          </div>
          <div id="for-guests">
            <h2>How We Support Guests</h2>
            <p>Each home has its own page with live availability and prices. You complete your booking on Lodgify, our booking platform. Our guest pages explain booking, arrival and your stay.</p>
            <div className="guest-actions"><Link to="/#property" className="btn-primary-dark">See our holiday homes</Link><Link to="/guest-faq" className="btn-outline">Read the guest FAQ</Link></div>
          </div>
        </div>
      </section>
      <section className="guest-section guest-section--soft" id="ras-al-khaimah" aria-labelledby="rak-title">
        <div className="container company-split">
          <img className="company-photo" src="/pacific-apt-15.webp" alt="Bay with clear water, a sandy beach and palm trees on Marjan Island" width={1600} height={1067} loading="lazy" />
          <div>
            <h2 id="rak-title">Why Ras Al Khaimah</h2>
            <p>Beaches, mountains and history lie close together in this emirate. We keep our work here so that we can know the homes and communities we look after.</p>
            <p><Link to="/explore-rak">Explore Ras Al Khaimah</Link></p>
          </div>
        </div>
      </section>
      <Section id="founder" title="Our Founder">
        <div className="founder">
          {FOUNDER_PHOTO ? <img src={FOUNDER_PHOTO} alt={`${FOUNDER}, founder of Holiday Home Host`} loading="lazy" /> : null}
          <div><h3>{FOUNDER}</h3><p>Founder, Holiday Home Host</p></div>
        </div>
      </Section>
    </BusinessPage>
  );
}
