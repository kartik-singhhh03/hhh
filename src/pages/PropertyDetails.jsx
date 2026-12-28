import { useEffect, useRef, useState } from "react";
import { useParams, useSearchParams, Link } from "react-router-dom";
import Accordion from "../components/Accordion";
import Icon from "../components/Icon";
import Lightbox from "../components/Lightbox";
import Photo from "../components/Photo";
import { PropertyAmenities, PropertyRooms } from "../components/PropertySections";
import { PhotoMissing, PriceLabel, PropertiesError, StaleNote } from "../components/PropertyStates";
import Reveal from "../components/Reveal";
import StayQuote from "../components/StayQuote";
import Wave from "../components/Wave";
import { getContactDetails } from "../config/business";
import { contactLink } from "../content/enquiryLinks";
import { useProperty } from "../context/PropertiesProvider";
import { formatTime, propertyFacts, propertyHighlights, publicTitle } from "../lib/propertyDisplay";
import { applySeo, buildMissingPropertySeo, buildPropertySeo } from "../lib/seo";
import { findSearchProblems, readSearch } from "../lib/staySearch";
import "./PropertyDetails.css";

const BEFORE_YOU_BOOK = [
  { to: "/guest-faq", icon: "help", label: "Guest FAQ", text: "Booking, arrival and your stay" },
  { to: "/booking-terms", icon: "description", label: "Booking terms", text: "Where to find the terms of your stay" },
  { to: "/security-deposit", icon: "shield", label: "Security deposit", text: "How you learn about any requirement" },
  { to: "/explore-rak", icon: "explore", label: "Explore Ras Al Khaimah", text: "Places to visit during your stay" },
];

/* ──────────────────────────────────────────────
   MAIN PAGE
────────────────────────────────────────────── */
export default function PropertyDetails() {
  const { id } = useParams();
  const { status, property, stale, reload } = useProperty(id);

  useEffect(() => {
    if (property) applySeo(buildPropertySeo(property));
    else applySeo(buildMissingPropertySeo(status === "notFound"));
  }, [property, status]);

  if (property) return <PropertyView key={property.id} property={property} stale={stale} />;

  if (status === "loading") {
    return (
      <div className="pd-page pd-page--loading" role="status" aria-busy="true" aria-label="Loading property">
        <div className="container">
          <div className="property-skeleton property-skeleton--gallery" style={{ marginBottom: 32 }} />
          <div className="property-skeleton property-skeleton--title" />
          <div className="property-skeleton property-skeleton--facts" />
          <div className="property-skeleton property-skeleton--line" />
          <div className="property-skeleton property-skeleton--line" />
        </div>
      </div>
    );
  }

  return (
    <main className="pd-page">
      <div className="container">
        {status === "notFound" ? (
          <div className="pd-not-found">
            <h1>Property Not Found</h1>
            <p>We couldn&apos;t find the property you were looking for.</p>
            <Link to="/" className="btn-primary-dark">
              Back to Home
            </Link>
          </div>
        ) : (
          <PropertiesError onRetry={reload} />
        )}
      </div>
    </main>
  );
}

const GALLERY_SIZE = 4; // one large photo and three smaller ones; phones can swipe through all

/** Photos. Wide screens show an arrangement of four, phones a row to swipe. */
function PropertyGallery({ property, onOpen }) {
  const [current, setCurrent] = useState(0);
  const { photos } = property;
  if (photos.length === 0) return <div className="pd-photo-missing-wrap"><PhotoMissing /></div>;

  const onScroll = ({ currentTarget: row }) => {
    const step = row.querySelector(".pd-hero-img").offsetWidth + 8;
    setCurrent(Math.min(photos.length - 1, Math.round(row.scrollLeft / step)));
  };
  const count = Math.min(photos.length, GALLERY_SIZE) - 1;
  return (
    <div className="pd-gallery-frame">
      <div className={`pd-gallery-inner${count === 0 ? " pd-gallery-inner--single" : ""}`} onScroll={onScroll}>
        <Reveal className="pd-gallery-main">
          <button type="button" className="pd-hero-img" onClick={() => onOpen(0)} aria-label="Open photo 1">
            <Photo property={property} index={0} sizes="(max-width: 760px) 92vw, 760px" eager />
          </button>
        </Reveal>
        {count > 0 ? (
          <div className="pd-thumbs" data-count={count}>
            {photos.slice(1).map((photo, i) => (
              <button type="button" className={`pd-thumb${i + 1 < GALLERY_SIZE ? "" : " pd-thumb--more"}`} key={photo.url} onClick={() => onOpen(i + 1)} aria-label={`Open photo ${i + 2}`}>
                <Photo property={property} index={i + 1} sizes={i === 0 ? "(max-width: 760px) 92vw, 500px" : "(max-width: 760px) 92vw, 250px"} />
              </button>
            ))}
          </div>
        ) : null}
      </div>
      {photos.length > 1 ? (
        <>
          <span className="pd-gallery-count" aria-hidden="true">{current + 1} / {photos.length}</span>
          <button type="button" className="pd-all-photos" onClick={() => onOpen(0)}>
            <Icon name="photo_library" />
            All {photos.length} photos
          </button>
        </>
      ) : null}
    </div>
  );
}

function PropertyView({ property, stale }) {
  const [params] = useSearchParams();
  const search = readSearch(params); // from /search; dates that cannot be right are ignored
  const chosen = Object.keys(findSearchProblems(search)).length === 0 ? search : null;
  const [openPhoto, setOpenPhoto] = useState(null);
  const panel = useRef(null);
  const [panelSeen, setPanelSeen] = useState(false);

  // On phones a bar offers the calendar until the booking panel is on screen or passed.
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setPanelSeen(entry.isIntersecting || entry.boundingClientRect.top < 0));
    observer.observe(panel.current);
    return () => observer.disconnect();
  }, []);

  const { photos, houseRuleGroups } = property;
  const title = publicTitle(property);
  const highlights = propertyHighlights(property);
  const checkIn = formatTime(property.checkInTime);
  const checkOut = formatTime(property.checkOutTime);
  const stats = [
    ...propertyFacts(property),
    checkIn && { key: "checkIn", icon: "login", label: "Check-in", value: checkIn },
    checkOut && { key: "checkOut", icon: "logout", label: "Check-out", value: checkOut },
  ].filter(Boolean);
  const rules = [
    checkIn && { icon: "login", text: `Check-in from ${checkIn}` },
    checkOut && { icon: "logout", text: `Check-out by ${checkOut}` },
    property.petsAllowed !== null && { icon: "pets", text: property.petsAllowed ? "Pets allowed" : "No pets allowed" },
    property.adultsOnly && { icon: "person", text: "Adults only" },
  ].filter(Boolean);

  // This page's own calendar, so never another property's.
  const goToCalendar = (event) => {
    event.preventDefault();
    document.getElementById("availability")?.scrollIntoView();
  };

  return (
    <main className="pd-page">
      {openPhoto !== null ? (
        <Lightbox items={photos.map((_, index) => ({ property, index }))} current={openPhoto} onChange={setOpenPhoto} onClose={() => setOpenPhoto(null)} />
      ) : null}

      <div className="container">
        <nav className="pd-breadcrumb" aria-label="Breadcrumb">
          <Link to="/#property">Our Properties</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{title}</span>
        </nav>
      </div>

      <section className="pd-gallery" aria-label="Photos">
        <div className="container"><PropertyGallery property={property} onOpen={setOpenPhoto} /></div>
      </section>

      <div className="container">
        <header className="pd-header-inner">
          <div className="pd-intro">
            {property.generalLocation ? <p className="pd-location">{property.generalLocation}</p> : null}
            <Reveal as="h1" kind="rise" className="pd-title">{title}</Reveal>
            {property.intro ? <p className="pd-lead">{property.intro}</p> : null}
          </div>
          <div className="pd-offer">
            <div className="pd-price-block"><PriceLabel price={property.startingPrice} /></div>
            <a href="#availability" className="btn-primary-dark" onClick={goToCalendar}>Choose your dates</a>
            {stale ? <StaleNote /> : null}
          </div>
        </header>
        {stats.length > 0 ? (
          <div className="pd-stats-bar">
            {stats.map((stat, i) => (
              <div className="pd-stat" key={stat.key} style={{ "--i": i }}>
                <Icon name={stat.icon} />
                <span className="pd-stat-label">{stat.label}</span>
                <span className="pd-stat-value">{stat.value}</span>
              </div>
            ))}
          </div>
        ) : null}

        {property.about || highlights.length > 0 ? (
          <section className="pd-about" aria-labelledby="pd-about-title">
            <div>
              <Reveal as="h2" kind="rise" className="pd-section-title" id="pd-about-title">About this home</Reveal>
              {property.about ? <p className="pd-about-text">{property.about}</p> : null}
            </div>
            {highlights.length > 0 ? (
              <ul className="pd-highlights" aria-label="Highlights">
                {highlights.map(({ key, icon, label }) => (
                  <li key={key}><Icon name={icon} />{label}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}
      </div>

      {/* Live Lodgify data */}
      <section className="pd-booking" ref={panel} aria-labelledby="pd-booking-title">
        <div className="container">
          <div className="pd-booking-head">
            <Reveal as="h2" kind="rise" className="pd-section-title" id="pd-booking-title">Availability and price</Reveal>
            <p>Choose your dates to see the full price of your stay.</p>
          </div>
          <StayQuote key={property.id} property={property} chosen={chosen} />
        </div>
      </section>

      <PropertyRooms property={property} onOpen={setOpenPhoto} />

      <div className="container">
        <PropertyAmenities property={property} />
      </div>

      {rules.length > 0 || houseRuleGroups.length > 0 ? (
        <section className="pd-rules" aria-labelledby="pd-rules-title">
          <div className="container">
            <div>
              <Reveal as="h2" kind="rise" className="pd-section-title" id="pd-rules-title">House rules</Reveal>
              <ul className="pd-rules-grid">
                {rules.map((rule) => (
                  <li className="pd-rule-card" key={rule.text}>
                    <Icon name={rule.icon} />
                    {rule.text}
                  </li>
                ))}
              </ul>
              <p className="pd-rules-note">Please refer to the terms provided during your booking. <Link to="/booking-terms">About booking terms</Link></p>
            </div>
            <Accordion items={houseRuleGroups.map(({ id, title: name, lines }) => ({ id: `rules-${id}`, title: name, content: lines.length > 1 ? { list: lines } : { text: lines[0] } }))} />
          </div>
        </section>
      ) : null}

      {/* General area only */}
      {property.generalLocation ? (
        <section className="pd-place" aria-labelledby="pd-place-title">
          {photos.length > 0 ? (
            <Reveal className="pd-place-photo"><Photo property={property} index={Math.max(0, property.areaPhotoIndex)} sizes="100vw" /></Reveal>
          ) : null}
          <div className="container">
            <div className="pd-location-address">
              <h2 className="pd-section-title" id="pd-place-title">Location</h2>
              <p className="pd-place-name">{property.generalLocation}</p>
              {property.areaText ? <p>{property.areaText}</p> : null}
              <p><small>The map shows the approximate area. You receive the arrival details after your booking.</small></p>
              <div className="actions">
                <a href={`https://maps.google.com/?q=${encodeURIComponent(property.generalLocation)}`} target="_blank" rel="noopener noreferrer" className="btn-primary-dark">
                  Open in Maps
                </a>
                <Link to="/explore-rak" className="btn-outline">Places to visit</Link>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      <div className="container pd-info-pair">
        <section aria-labelledby="pd-before-title">
          <h2 className="pd-section-title" id="pd-before-title">Before you book</h2>
          <ul className="pd-guest-links">
            {BEFORE_YOU_BOOK.map(({ to, icon, label, text }) => (
              <li key={to}>
                <Link to={to}>
                  <Icon name={icon} />
                  <span><strong>{label}</strong>{text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <section className="pd-host" aria-labelledby="pd-host-title">
          <img src="/hhh-mark.webp" alt="" width={120} height={90} loading="lazy" decoding="async" />
          <h2 className="pd-section-title" id="pd-host-title">Your host</h2>
          <p>Holiday Home Host looks after this home and your stay. Ask us anything before you book.</p>
          {getContactDetails().map(({ id, icon, text, href }) => (
            <div className="pd-host-detail" key={id}>
              <Icon name={icon} />
              <a href={href} {...(href.startsWith("https:") && { target: "_blank", rel: "noopener noreferrer" })}>{text}</a>
            </div>
          ))}
        </section>
      </div>

      <section className="pd-cta-section" aria-labelledby="pd-cta-title">
        <div className="container">
          <div className="pd-cta-panel">
            <Wave />
            <Reveal as="h2" kind="rise" id="pd-cta-title">When would you like to come?</Reveal>
            <p>Pick your dates and see the full price of your stay before you decide.</p>
            <div className="actions">
              <a href="#availability" className="btn-primary" onClick={goToCalendar} id={`pd-cta-check-${property.id}`}>Check Availability</a>
              <Link to={contactLink("stay", property.id)} className="btn-outline btn-outline--light" id={`pd-cta-contact-${property.id}`}>Contact Host</Link>
            </div>
          </div>
          {photos.length > 0 ? (
            <div className="pd-cta-photo"><Photo property={property} index={photos.length > 1 ? 1 : 0} sizes="(max-width: 760px) 100vw, 560px" alt="" /></div>
          ) : null}
        </div>
      </section>

      {panelSeen ? null : (
        <div className="pd-mobile-bar">
          <div><PriceLabel price={property.startingPrice} /></div>
          <a href="#availability" className="btn-primary-dark" onClick={goToCalendar}>Check dates</a>
        </div>
      )}
    </main>
  );
}
