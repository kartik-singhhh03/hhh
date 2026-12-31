import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { GuestHelp, HomeChoices } from "../components/GuestPage";
import Icon from "../components/Icon";
import Reveal from "../components/Reveal";
import Scene from "../components/Scene";
import { EXPLORE_RAK } from "../content/guestPages";
import "../components/GuestPage.css";
import "./ExploreRak.css";

/** The whole card opens the place's page on the official tourism website. */
function Place({ theme, place: { name, text, url, icon, photo, scene = theme.id } }) {
  return (
    <li className="place">
      <Reveal className="place-art">
        {photo ? <img src={photo.src} width={photo.width} height={photo.height} alt={photo.alt} loading="lazy" decoding="async" /> : <><Scene kind={scene} /><Icon name={icon} /></>}
      </Reveal>
      <div className="place-text">
        <span className="place-label">{theme.label}</span>
        <h3>{name}</h3>
        <p>{text}</p>
        <a href={url} target="_blank" rel="noopener noreferrer">Explore location<span className="visually-hidden">: {name}, on the official tourism website (opens in a new tab)</span><Icon name="explore" /></a>
      </div>
    </li>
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
        <img src="/pacific-apt-10.webp" alt="Sandy bay on Al Marjan Island, seen from above" fetchPriority="high" />
      </header>

      {EXPLORE_RAK.map((theme) => (
        <section className={`rak-theme rak-theme--${theme.id}`} id={theme.id} aria-labelledby={`${theme.id}-title`} key={theme.id}>
          <div className="container">
            <header>
              <h2 id={`${theme.id}-title`}>{theme.title}</h2>
              <p>{theme.text}</p>
            </header>
            <ul className="places">{theme.places.map((place) => <Place key={place.name} place={place} theme={theme} />)}</ul>
          </div>
        </section>
      ))}

      <section className="guest-section rak-stay" aria-labelledby="stay-title">
        <div className="container">
          <h2 id="stay-title">Stay in Ras Al Khaimah</h2>
          <p>Compare our homes and choose the area that suits your plans. Prices and dates come straight from our booking system.</p>
          <HomeChoices />
        </div>
      </section>
      <GuestHelp />
    </main>
  );
}
