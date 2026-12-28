import Accordion from "../components/Accordion";
import GuestPage, { HowToBook } from "../components/GuestPage";
import { answerFor, FAQ_CATEGORIES } from "../content/guestFaq";
import { PRE_ARRIVAL } from "../content/guestPages";
import { useProperties } from "../context/PropertiesProvider";
import Icon from "../components/Icon";

export default function GuestFaq() {
  const { properties } = useProperties();
  return (
    <GuestPage image="/pacific-apt-4.webp" imageAlt="Bedroom with a window towards the sea" label="Guest Information" title="Guest FAQ" intro="Answers about booking, our holiday homes, your arrival and your stay in Ras Al Khaimah.">
      <section className="guest-section">
        <div className="container faq-layout">
          <nav aria-label="FAQ categories">
            <ul className="guest-categories">
              {FAQ_CATEGORIES.map(({ id, title }) => <li key={id}><a href={`#${id}`}>{title}</a></li>)}
              <li><a href="#before-you-arrive">Before You Arrive</a></li>
            </ul>
          </nav>
          <div>
            {FAQ_CATEGORIES.map(({ id, title, questions }) => (
              <section className="faq-group" style={{ padding: 0 }} id={id} key={id} aria-labelledby={`${id}-title`}>
                <h2 id={`${id}-title`}>{title}</h2>
                <Accordion items={questions.map((question) => ({ id: question.id, title: question.q, content: answerFor(question, properties) }))} />
              </section>
            ))}
          </div>
        </div>
      </section>
      <section className="guest-section faq-arrive" id="before-you-arrive" aria-labelledby="before-you-arrive-title">
        <div className="container">
          <h2 id="before-you-arrive-title">Before You Arrive</h2>
          <ul className="guest-cards">
            {PRE_ARRIVAL.map(({ icon, title, text }) => (
              <li key={title}>
                <Icon name={icon} />
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <HowToBook />
    </GuestPage>
  );
}
