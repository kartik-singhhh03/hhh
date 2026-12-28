import Reveal from "./Reveal";

/**
 * A full-width photo with a heading, and smaller photos that overlap its edge.
 *
 * @param {{ id: string, title: string, subtitle: string, image: string, action?: React.ReactNode,
 *   cards: { title: string, desc: string, image: string, alt: string }[] }} props
 */
export default function ExploreSection({ id, title, subtitle, image, cards, action }) {
  return (
    <section className="explore-section" id={id} aria-labelledby={`${id}-title`}>
      <div className="explore-wide">
        <img src={image} alt="" loading="lazy" decoding="async" width={1600} height={1067} />
        <div className="container">
          <Reveal as="h2" kind="rise" className="section-title" id={`${id}-title`}>{title}</Reveal>
          <p>{subtitle}</p>
          {action}
        </div>
      </div>
      <div className="container">
        <ul className="explore-cards">
          {cards.map((card) => (
            <li className="explore-card" key={card.title}>
              <div className="explore-card-photo"><img src={card.image} alt={card.alt} loading="lazy" decoding="async" width={800} height={1000} /></div>
              <h3>{card.title}</h3>
              <p>{card.desc}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
