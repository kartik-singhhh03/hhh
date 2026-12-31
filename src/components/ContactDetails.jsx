import { getContactDetails } from "../config/business";
import Icon from "./Icon";

/** The approved ways to reach the company, plus its general area. */
export default function ContactDetails() {
  return (
    <>
      <div className="contact-detail">
        <Icon name="location_on" className="contact-detail-icon" />
        <div className="contact-detail-text"><strong>Location</strong>Ras Al Khaimah, United Arab Emirates</div>
      </div>
      {getContactDetails({ all: true }).map(({ id, icon, label, text, href }) => (
        <div className="contact-detail" key={id}>
          <Icon name={icon} className="contact-detail-icon" />
          <div className="contact-detail-text">
            <strong>{label}</strong>
            <a href={href} {...(href.startsWith("https:") && { target: "_blank", rel: "noopener noreferrer" })}>{text}</a>
          </div>
        </div>
      ))}
    </>
  );
}
