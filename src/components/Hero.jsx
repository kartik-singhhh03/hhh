import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useProperties } from "../context/PropertiesProvider";
import { getPropertyRoutePath, publicTitle } from "../lib/propertyDisplay";
import Photo from "./Photo";
import { PriceLabel } from "./PropertyStates";
import Wave from "./Wave";

const LINES = ["Holiday homes", "on the coast of", "Ras\u00a0Al\u00a0Khaimah"];

const goToHomes = (event) => {
  event.preventDefault();
  document.getElementById("property")?.scrollIntoView();
};

/** The first homes with today's starting prices. Shows nothing until they are known. */
function HeroHomes() {
  const { properties } = useProperties();
  if (properties.length === 0) return null;
  return (
    <ul className="hero-homes" aria-label="Our homes">
      {properties.slice(0, 3).map((property) => (
        <li key={property.id}>
          <Link to={getPropertyRoutePath(property)}>
            <span className="hero-home-photo">{property.photos.length > 0 ? <Photo property={property} index={0} sizes="88px" alt="" eager /> : null}</span>
            <span className="hero-home-text">
              <span className="hero-home-name">{publicTitle(property)}</span>
              <span className="hero-home-price"><PriceLabel price={property.startingPrice} /></span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/* The photo is one of the company's own: the bay beside its home on Marjan Island. */
export default function Hero() {
  // index.html shows the same photo while the page is still loading.
  useEffect(() => document.getElementById("hero-lcp")?.remove(), []);

  return (
    <section className="hero" id="hero">
      <picture className="hero-bg">
        <source media="(max-width: 640px)" srcSet="/hero-marjan-mobile.webp" />
        <img
          src="/hero-marjan.webp" srcSet="/hero-marjan-960.webp 960w, /hero-marjan.webp 1600w" sizes="100vw"
          alt="" fetchPriority="high" width={1600} height={1067}
        />
      </picture>
      <div className="hero-overlay"></div>
      <div className="container hero-content">
        <div className="hero-main">
          <Wave className="hero-wave" />
          <h1 className="hero-title">
            {LINES.map((line, i) => <span className="hero-line" key={line}><span style={{ "--i": i }}>{line}{i < LINES.length - 1 ? " " : null}</span></span>)}
          </h1>
          <p className="hero-sub">Choose your home, see its live availability and price, and book your stay online.</p>
          <div className="actions hero-actions">
            <a href="#property" className="btn-primary" onClick={goToHomes}>Book Your Stay</a>
            <Link to="/property-owners" className="btn-outline btn-outline--light">For Property Owners</Link>
          </div>
        </div>
        <HeroHomes />
      </div>
      <a href="#property" className="hero-scroll" onClick={goToHomes} aria-label="Scroll to our homes"><span></span></a>
    </section>
  );
}
