import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { useProperties } from "../context/PropertiesProvider";
import { BOOKING_STEPS } from "../content/guestPages";
import { getPropertyRoutePath, publicTitle } from "../lib/propertyDisplay";
import Icon from "./Icon";
import Photo from "./Photo";
import Reveal from "./Reveal";
import { PriceLabel, PropertiesError } from "./PropertyStates";
import "./GuestPage.css";

/** Frame of every guest page: one h1, an introduction, and help at the end. */
export default function GuestPage({ label, title, intro, image, imageAlt, children }) {
  const { hash } = useLocation();
  useEffect(() => {
    // This page loads after the browser looked for the section in the address.
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView?.();
  }, [hash]);

  return (
    <main className="guest-page">
      <header className="guest-hero">
        <div className="container">
          <div>
            <span className="section-label">{label}</span>
            <h1>{title}</h1>
            <p>{intro}</p>
          </div>
        </div>
        {image ? <img className="guest-hero-photo" src={image} alt={imageAlt} fetchPriority="high" /> : null}
      </header>
      {children}
      <GuestHelp />
    </main>
  );
}

const HELP_LINKS = [
  { to: "/guest-faq", label: "Guest FAQ" },
  { to: "/booking-terms", label: "Booking Terms" },
  { to: "/security-deposit", label: "Security Deposit" },
  { to: "/contact", label: "Contact Us" },
];

/** Where to go next. The page you are on is left out. */
export function GuestHelp({ title = "Need more information?" }) {
  const { pathname } = useLocation();
  return (
    <section className="guest-help" aria-labelledby="guest-help-title">
      <div className="container">
        <h2 id="guest-help-title">{title}</h2>
        <ul>
          {HELP_LINKS.filter((link) => link.to !== pathname).map(({ to, label }) => (
            <li key={to}>
              <Link to={to}>{label}</Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Every current home with its own price and calendar. Nothing is fixed here. */
export function HomeChoices() {
  const { status, properties, reload } = useProperties();
  if (status === "loading") return <div className="property-skeleton guest-homes-loading" role="status" aria-label="Loading holiday homes" />;
  if (status === "error") return <PropertiesError onRetry={reload} />;
  if (properties.length === 0) return <p>There are no holiday homes to show right now. Please check back soon.</p>;
  return (
    <ul className="guest-homes">
      {properties.map((property) => (
        <li key={property.id}>
          {property.photos.length > 0 ? <Photo property={property} index={0} sizes="(max-width: 640px) 100vw, 400px" width={800} height={500} /> : null}
          <div className="guest-home-text">
            <h3>{publicTitle(property)}</h3>
            {property.city ? <p className="guest-home-fact"><Icon name="location_on" />{property.city}</p> : null}
            {property.maxGuests ? <p className="guest-home-fact"><Icon name="group" />Up to {property.maxGuests} guests</p> : null}
            <div className="guest-home-price"><PriceLabel price={property.startingPrice} /></div>
            <Link to={`${getPropertyRoutePath(property)}#availability`} className="btn-primary-dark" aria-label={`Check dates for ${publicTitle(property)}`}>
              Check Dates
            </Link>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** `photo`: the homepage version, with a photo beside the steps. */
export function HowToBook({ withHomes = false, photo = false }) {
  return (
    <section className={`guest-section ${photo ? "how-to-book--photo" : "guest-section--soft"}`} id="how-to-book" aria-labelledby="how-to-book-title">
      <div className="container">
        {photo ? (
          <Reveal className="how-photo">
            <img src="/image-10.webp" alt="Bedroom with fresh linen and a bright window" width={922} height={1280} loading="lazy" decoding="async" />
          </Reveal>
        ) : null}
        <div>
          <h2 id="how-to-book-title">How to Book Your Stay</h2>
          <ol className="guest-steps">
            {BOOKING_STEPS.map((step) => (
              <li key={step.title}><h3>{step.title}</h3><p>{step.text}</p></li>
            ))}
          </ol>
          {withHomes ? <HomeChoices /> : <Link to="/#property" className="btn-primary-dark">Browse holiday homes</Link>}
        </div>
      </div>
    </section>
  );
}
