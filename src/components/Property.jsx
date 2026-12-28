import { Link, useNavigate } from "react-router-dom";
import { useProperties } from "../context/PropertiesProvider";
import { getPropertyRoutePath, propertyFacts, publicTitle, summarise } from "../lib/propertyDisplay";
import { toQuery } from "../lib/staySearch";
import Photo from "./Photo";
import Reveal from "./Reveal";
import SearchForm from "./SearchForm";
import {
  PhotoMissing, PriceLabel, PropertiesEmpty, PropertiesError, PropertyCardSkeleton, StaleNote,
} from "./PropertyStates";
import Icon from "./Icon";

const CARD_FACTS = ["guests", "bedrooms", "bathrooms", "area"];

/** One home as a spread: a large photo, a second one, and a panel over its edge. */
function PropertyCard({ property }) {
  const facts = propertyFacts(property).filter((fact) => CARD_FACTS.includes(fact.key));
  const summary = summarise(property.intro, 170);
  const path = getPropertyRoutePath(property);
  const name = publicTitle(property);

  return (
    <article className="property-wrap">
      <Reveal className="property-image-wrap">
        {property.photos.length > 0
          ? <Photo property={property} index={0} sizes="(max-width: 900px) 100vw, 860px" width={1200} height={800} />
          : <PhotoMissing />}
      </Reveal>
      {property.photos.length > 1 ? (
        <div className="property-second"><Photo property={property} index={1} sizes="260px" width={480} height={360} /></div>
      ) : null}
      <div className="property-info">
        {property.generalLocation ? <p className="property-location">{property.generalLocation}</p> : null}
        <h3 className="property-title">{name}</h3>
        {summary ? <p className="property-desc">{summary}</p> : null}
        {facts.length > 0 ? (
          <ul className="property-specs">
            {facts.map((fact) => (
              <li className="spec-item" key={fact.key}>
                <Icon name={fact.icon} />
                <span><span className="spec-value">{fact.value}</span>{fact.key === "area" ? null : ` ${fact.value === 1 ? fact.label.toLowerCase().slice(0, -1) : fact.label.toLowerCase()}`}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="property-price-tag"><PriceLabel price={property.startingPrice} /></div>
        <div className="property-buttons">
          <Link to={`${path}#availability`} className="btn-primary-dark" aria-label={`Check Availability: ${name}`}>Check Availability</Link>
          <Link to={path} className="property-more" aria-label={`Know More: ${name}`}><span className="link-line">Know More</span></Link>
        </div>
      </div>
    </article>
  );
}

export default function Property() {
  const { status, properties, stale, reload } = useProperties();
  const navigate = useNavigate();

  return (
    <section className="property-section" id="property" aria-labelledby="property-title">
      <div className="container">
        <div className="section-head">
          <Reveal as="h2" kind="rise" className="section-title" id="property-title">Choose your holiday home</Reveal>
          <p>Choose your dates to see which homes are free and what the whole stay costs, or look at each home below.</p>
          {stale ? <StaleNote /> : null}
        </div>

        {properties.length > 0 ? <SearchForm onSearch={(search) => navigate(`/search${toQuery(search)}`)} /> : null}
        {status === "error" ? <PropertiesError onRetry={reload} /> : null}
        {status === "ready" && properties.length === 0 ? <PropertiesEmpty /> : null}
        {status === "loading" ? <PropertyCardSkeleton /> : null}
        {properties.length > 0 ? (
          <div className="property-spreads">
            {properties.map((property) => <PropertyCard key={property.id} property={property} />)}
          </div>
        ) : null}
      </div>
    </section>
  );
}
