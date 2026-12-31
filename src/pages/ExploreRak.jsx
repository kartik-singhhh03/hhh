import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { GuestHelp, HomeChoices } from "../components/GuestPage";
import Icon from "../components/Icon";
import Reveal from "../components/Reveal";
import Wave from "../components/Wave";
import { DESTINATION_PHOTOS as PHOTOS, PHOTO_CREDITS } from "../content/destinationPhotos";
import { EXPLORE_RAK, OFFICIAL_GUIDE_URL } from "../content/guestPages";
import "../components/GuestPage.css";
import "./ExploreRak.css";

/** A photo in the size that fits the screen. Its credit is at the end of the page. */
function Picture({ photo, sizes, eager = false }) {
  const { src, srcSet, width, height, alt } = PHOTOS[photo];
  return <img src={src} srcSet={srcSet} sizes={srcSet ? sizes : undefined} width={width} height={height} alt={alt} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} decoding="async" />;
}

function Place({ place, label, sizes }) {
  return (
    <li className={place.photo ? "place" : "place place--text"}>
      {place.photo ? <Reveal className="place-photo"><Picture photo={place.photo} sizes={sizes} /></Reveal> : null}
      <div className="place-text">
        {label ? <span className="place-label">{label}</span> : null}
        <h3>{place.name}</h3>
        <p>{place.text}</p>
        {place.url ? <a href={place.url} target="_blank" rel="noopener noreferrer">Explore location<span className="visually-hidden">: {place.name}, on the official tourism website (opens in a new tab)</span><Icon name="explore" /></a> : null}
      </div>
    </li>
  );
}

/** Each theme has its own arrangement. See ExploreRak.css. */
function Theme({ theme: { id, title, text, label, photo, places } }) {
  return (
    <section className={`rak-theme rak-theme--${id}`} id={id} aria-labelledby={`${id}-title`}>
      <div className="container">
        <header>
          <h2 id={`${id}-title`}>{title}</h2>
          <p>{text}</p>
        </header>
        {photo ? <figure><Picture photo={photo} sizes="(max-width: 900px) 100vw, 50vw" /><figcaption>{PHOTOS[photo].credit.place}</figcaption></figure> : null}
        <ul className="places">
          {places.map((place) => <Place key={place.name} place={place} label={label} sizes="(max-width: 760px) 100vw, 60vw" />)}
        </ul>
      </div>
    </section>
  );
}

export default function ExploreRak() {
  const { hash } = useLocation();
  useEffect(() => {
    // This page loads after the browser looked for the section in the address.
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView?.();
  }, [hash]);

  return (
    <main className="guest-page rak-page">
      <header className="rak-hero">
        <div className="container">
          <h1>Explore <span>Ras Al Khaimah</span></h1>
          <div>
            <p>From quiet beaches and mountain landscapes to culture, dining and unforgettable coastal experiences.</p>
            <nav aria-label="Sections of this guide">
              <ul>{EXPLORE_RAK.map(({ id, title }) => <li key={id}><a href={`#${id}`}>{title}</a></li>)}</ul>
            </nav>
          </div>
        </div>
        <Picture photo="hero" sizes="100vw" eager />
      </header>

      {EXPLORE_RAK.map((theme) => <Theme key={theme.id} theme={theme} />)}

      <section className="rak-plan" aria-labelledby="plan-title">
        <div className="container">
          <div>
            <Wave />
            <h2 id="plan-title">Plan Your Visit</h2>
          </div>
          <div>
            <p>Opening times, tickets and access can change. Please check with each place before you set out, especially for the mountains and in summer.</p>
            <a className="btn-primary-dark" href={OFFICIAL_GUIDE_URL} target="_blank" rel="noopener noreferrer">Official tourism website<span className="visually-hidden"> (opens in a new tab)</span></a>
          </div>
        </div>
      </section>

      <section className="guest-section rak-stay" aria-labelledby="stay-title">
        <div className="container">
          <h2 id="stay-title">Stay in Ras Al Khaimah</h2>
          <p>Compare our homes and choose the area that suits your plans. Prices and dates come straight from our booking system.</p>
          <HomeChoices />
        </div>
      </section>

      <section className="rak-credits" aria-labelledby="credits-title">
        <div className="container">
          <h2 id="credits-title">Photo Credits</h2>
          <p>These photos come from Wikimedia Commons. They were cropped and resized.</p>
          <ul>
            {PHOTO_CREDITS.map(({ place, author, source, licence }) => (
              <li key={source}><a href={source} target="_blank" rel="noopener noreferrer">{place}</a>, by {author}, <a href={licence.url} target="_blank" rel="noopener noreferrer license">{licence.name}</a></li>
            ))}
          </ul>
        </div>
      </section>
      <GuestHelp />
    </main>
  );
}
