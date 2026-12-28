import { Link } from "react-router-dom";
import Reveal from "./Reveal";
import Icon from "./Icon";

const SERVICES = [
  { icon: "home_work", to: "/services#management", title: "Holiday home management", text: "Reservations, guest communication, housekeeping and maintenance coordination." },
  { icon: "key", to: "/post-handover-services", title: "Post-handover services", text: "Inspection and coordination after you receive your property from the developer." },
  { icon: "chair", to: "/post-handover-services", title: "Property setup", text: "Furnishing, photography and readiness, as agreed with you." },
  { icon: "public", to: "/post-handover-services#overseas", title: "Support for overseas investors", text: "Someone on site, so you do not have to travel for every step." },
  { icon: "fact_check", to: "/services#reporting", title: "Ongoing oversight", text: "Regular inspections and reporting on your property." },
];

export default function OwnerCta() {
  return (
    <section className="owner-cta-section" id="owners" aria-labelledby="owners-title">
      <Reveal className="owner-photo">
        <img src="/image-7.webp" alt="Curved residential buildings beside a pool" width={1280} height={944} loading="lazy" decoding="async" />
      </Reveal>
      <div className="owner-text">
        <Reveal as="h2" kind="rise" className="section-title" id="owners-title">Professional care for your holiday home</Reveal>
        <p className="owner-intro">From handover and setup to daily management and reporting, we support owners and investors with property in Ras Al Khaimah.</p>
        <ul className="owner-services">
          {SERVICES.map(({ icon, to, title, text }) => (
            <li key={title}>
              <Link to={to}>
                <Icon name={icon} />
                <span><strong>{title}</strong>{text}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="actions">
          <Link to="/property-owners#enquiry" className="btn-primary">Discuss Your Property</Link>
          <Link to="/how-it-works" className="btn-outline btn-outline--light">See how it works</Link>
        </div>
      </div>
    </section>
  );
}
