import Icon from "./Icon";
const REASONS = [
  { icon: "event_available", title: "Live availability", text: "Dates and prices come directly from our booking system." },
  { icon: "receipt_long", title: "Clear prices", text: "You see the listed charges and the total before you go to the checkout." },
  { icon: "home_work", title: "Homes in our care", text: "We coordinate reservations, housekeeping and maintenance." },
  { icon: "handshake", title: "Clear agreements", text: "Owners know the scope and the costs before any work starts." },
];

/** What guests and owners can expect. Shown inside the company section. */
export default function Trust() {
  return (
    <ul className="trust-grid">
      {REASONS.map(({ icon, title, text }) => (
        <li key={title}>
          <Icon name={icon} className="icon-disc" />
          <h3>{title}</h3>
          <p>{text}</p>
        </li>
      ))}
    </ul>
  );
}
