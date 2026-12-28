import { Link } from "react-router-dom";
import BusinessPage, { FeeNotice, OwnerEnquiry, OwnerJourney, Section, ServicesLink } from "../components/BusinessPage";
import { SERVICE_AREAS } from "../content/ownerContent";
import Icon from "../components/Icon";

export default function PropertyOwners() {
  return (
    <BusinessPage
      label="For Property Owners" title="Holiday Home Management for Property Owners" image="/balcony-view.webp"
      intro="Management, setup and ongoing support for owners and investors with property in Ras Al Khaimah."
      actions={<><a href="#enquiry" className="btn-primary">Discuss Your Property</a><ServicesLink className="btn-outline btn-outline--light" /></>}
    >
      <Section id="owner-services" title="What We Can Do for You" intro="You decide which support you need. We agree the scope before anything starts.">
        <ul className="guest-cards guest-cards--three">
          {SERVICE_AREAS.map(({ id, icon, title, summary }) => (
            <li key={id}>
              <Icon name={icon} />
              <h3>{title}</h3>
              <p>{summary}</p>
              <p><Link to={`/services#${id}`}>More about {title.toLowerCase()}</Link></p>
            </li>
          ))}
          <li>
            <Icon name="key" />
            <h3>Post-Handover Services</h3>
            <p>Support after you receive a property from a developer, also when you live abroad.</p>
            <p><Link to="/post-handover-services">More about post-handover services</Link></p>
          </li>
        </ul>
      </Section>
      <OwnerJourney soft />
      <Section id="owner-fees" title="Fees and Costs"><FeeNotice /></Section>
      <OwnerEnquiry />
    </BusinessPage>
  );
}
