import { Link } from "react-router-dom";
import BusinessPage, { CheckList, DiscussLink, OwnerInvitation, Section } from "../components/BusinessPage";
import { SERVICE_AREAS } from "../content/ownerContent";
import Icon from "../components/Icon";

export default function Services() {
  return (
    <BusinessPage
      label="Our Services" title="Property Management Services in Ras Al Khaimah" image="/image-16.webp"
      intro="Holiday home management, performance follow-up and reporting for property owners."
      actions={<DiscussLink className="btn-primary" />}
    >
      <section className="guest-section" aria-label="Services">
        <div className="container">
          {SERVICE_AREAS.map(({ id, icon, title, text, items }) => (
            <div className="topic" id={id} key={id}>
              <div>
                <Icon name={icon} />
                <h2>{title}</h2>
              </div>
              <div><p>{text}</p><CheckList items={items} /></div>
            </div>
          ))}
        </div>
      </section>
      <Section id="after-handover" title="Post-Handover Services" intro="Have you just received your property from a developer? We can support you from the first inspection to daily management." soft>
        <Link to="/post-handover-services" className="btn-outline">See post-handover services</Link>
      </Section>
      <OwnerInvitation secondary={<Link to="/how-it-works" className="btn-outline btn-outline--light">See how it works</Link>} />
    </BusinessPage>
  );
}
