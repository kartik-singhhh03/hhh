import GuestPage, { HomeChoices } from "../components/GuestPage";
import { EXPLORE_RAK, OFFICIAL_GUIDE_URL } from "../content/guestPages";

export default function ExploreRak() {
  return (
    <GuestPage image="/pacific-apt-10.webp" imageAlt="Sandy bay on Marjan Island, seen from above" label="Your Destination" title="Explore Ras Al Khaimah" intro="Beaches, mountains and history in one emirate. A short guide to help you plan your days.">
      <section className="guest-section">
        <div className="container">
          <div className="guest-photos">
            <img src="/pacific-apt-15.webp" alt="Bay with clear water, a sandy beach and palm trees on Marjan Island" width={1600} height={1067} />
            <img src="/beach_hayat.jpeg" alt="Sandy beach and calm blue sea" width={1024} height={1536} />
          </div>
        </div>
      </section>
      <section className="guest-section" style={{ paddingTop: 0 }}>
        <div className="container">
          {EXPLORE_RAK.map(({ id, title, places }) => (
            <div className="topic" id={id} key={id}>
              <h2>{title}</h2>
              <ul className="guest-cards">{places.map(({ name, text }) => <li key={name}><h3>{name}</h3><p>{text}</p></li>)}</ul>
            </div>
          ))}
        </div>
      </section>
      <section className="guest-section guest-section--soft" aria-labelledby="plan-title">
        <div className="container">
          <h2 id="plan-title">Plan Your Visit</h2>
          <p>
            Opening times, tickets and access can change. Please check with each place, or see{" "}
            <a href={OFFICIAL_GUIDE_URL} target="_blank" rel="noopener noreferrer">Ras Al Khaimah’s official tourism website (opens in a new tab)</a>.
          </p>
        </div>
      </section>
      <section className="guest-section" aria-labelledby="stay-title">
        <div className="container">
          <h2 id="stay-title">Stay in Ras Al Khaimah</h2>
          <HomeChoices />
        </div>
      </section>
    </GuestPage>
  );
}
