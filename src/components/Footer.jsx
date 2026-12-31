import { useState } from "react";
import { Link } from "react-router-dom";
import { getApprovedBusinessValue, getContactDetails } from "../config/business";
import { isPublished, LEGAL_PAGES } from "../content/legalPages";
import Icon from "./Icon";

const FOOTER_SECTIONS = [
  {
    id: "quick-links",
    title: "Quick Links",
    links: [
      { to: "/", label: "Home" },
      { to: "/about", label: "About Us" },
      { to: "/gallery", label: "Gallery" },
      { to: "/partnerships", label: "Partnerships" },
      { to: "/contact", label: "Contact Us" },
    ],
  },
  {
    id: "guests",
    title: "Guests",
    links: [
      { to: "/search", label: "Book Your Stay" },
      { to: "/#property", label: "Our Properties" },
      { to: "/guest-faq", label: "Guest FAQ" },
      { to: "/booking-terms", label: "Booking Terms" },
      { to: "/security-deposit", label: "Security Deposit Policy" },
      { to: "/explore-rak", label: "Explore RAK" },
      { to: "/special-offers", label: "Special Offers" },
    ],
  },
  {
    id: "owners",
    title: "Property Owners",
    links: [
      { to: "/property-owners", label: "For Property Owners" },
      { to: "/services", label: "Services" },
      { to: "/post-handover-services", label: "Post-Handover Services" },
      { to: "/how-it-works", label: "How It Works" },
      { to: "/commission", label: "Commission" },
      { to: "/roi-calculator", label: "ROI Calculator" },
    ],
  },
  {
    id: "contact-info",
    title: "Contact",
    items: [
      ...getContactDetails().map(({ id, href, text }) => ({ href, label: id === "instagram" ? `Instagram ${text}` : id === "whatsapp" ? `WhatsApp ${text}` : text })),
    ],
  },
];

const licence = getApprovedBusinessValue("licence");

export default function Footer() {
  const [openSection, setOpenSection] = useState(null);

  const toggleSection = (id) => {
    setOpenSection((current) => (current === id ? null : id));
  };

  return (
    <footer className="footer" id="footer">
      <div className="footer-panel">
        <div className="footer-top">
          <div className="footer-brand">
            <img
              src="/hhh-mark.webp"
              alt="Holiday Home Host"
              className="footer-logo-img"
              width={420}
              height={310}
              loading="lazy"
            />
            <p>
              Holiday homes for guests, and holiday home management for property owners in Ras Al Khaimah.
            </p>
            <div className="footer-social">
              {getContactDetails().filter(({ id }) => id !== "email-bookings").map(({ id, icon, label, href }) => (
                <a key={id} href={href} className="social-icon" aria-label={`Holiday Home Host: ${label}`} {...(href.startsWith("https:") && { target: "_blank", rel: "noopener noreferrer" })}>
                  <Icon name={icon} />
                </a>
              ))}
            </div>
          </div>

          {FOOTER_SECTIONS.map((section) => (
            <div
              key={section.id}
              className={`footer-col${openSection === section.id ? " is-open" : ""}`}
            >
              <p className="footer-col-title">{section.title}</p>
              <button
                type="button"
                className="footer-col-toggle"
                aria-expanded={openSection === section.id}
                aria-controls={`footer-panel-${section.id}`}
                onClick={() => toggleSection(section.id)}
              >
                <span>{section.title}</span>
                <Icon name="keyboard_arrow_down" className="footer-col-chevron" />
              </button>
              <ul id={`footer-panel-${section.id}`}>
                {section.links
                  ? section.links.map((link) => (
                      <li key={link.to}>
                        <Link to={link.to}>{link.label}</Link>
                      </li>
                    ))
                  : section.items.map((item) => (
                      <li key={item.href}>
                        <a href={item.href} {...(item.href.startsWith("https:") && { target: "_blank", rel: "noopener noreferrer" })}>{item.label}</a>
                      </li>
                    ))}
              </ul>
            </div>
          ))}
        </div>
        {licence ? (
          <address className="footer-company">
            <strong>{getApprovedBusinessValue("legalName")}</strong>
            <span>{licence.authority}</span>
            <span className="footer-licence">Trade License No.: {licence.number}</span>
            <span>{licence.place}</span>
          </address>
        ) : null}
        <div className="footer-bottom">
          <span>&copy; 2026 {getApprovedBusinessValue("legalName")}. All rights reserved.</span>
          {/* A legal page is linked only when its approved text exists. */}
          <ul className="footer-legal">
            {[...LEGAL_PAGES.filter(isPublished), { path: "/booking-terms", title: "Booking Terms" }, { path: "/security-deposit", title: "Security Deposit" }]
              .map(({ path, title }) => <li key={path}><Link to={path}>{title}</Link></li>)}
          </ul>
        </div>
      </div>
    </footer>
  );
}
