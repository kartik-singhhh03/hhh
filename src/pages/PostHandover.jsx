import BusinessPage, { CheckList, DiscussLink, OwnerInvitation, OwnerJourney, Section, ServicesLink } from "../components/BusinessPage";
import { POST_HANDOVER_GROUPS } from "../content/ownerContent";

export default function PostHandover() {
  return (
    <BusinessPage
      label="For Property Owners" title="Post-Handover Property Services" image="/image-12.webp"
      intro="Support after you receive your property from the developer, from the first inspection to a home that is ready to use."
      actions={<><DiscussLink className="btn-primary" service="post-handover" /><ServicesLink className="btn-outline btn-outline--light" /></>}
    >
      <Section id="overseas" title="For Investors Who Live Abroad" intro="Handover often needs someone on site: to inspect, to document and to coordinate. We can do this for you and keep you informed, so that you do not have to travel for every step." />
      <Section id="stages" title="What We Coordinate for You" intro="You choose the parts you need. Together they cover the way from handover to a home that is looked after." soft>
        <ol className="stages">
          {POST_HANDOVER_GROUPS.map(({ title, text, items }) => (
            <li className="topic" key={title}>
              <h3 className="topic-title">{title}</h3>
              <div><p>{text}</p><CheckList items={items} /></div>
            </li>
          ))}
        </ol>
      </Section>
      <OwnerJourney />
      <OwnerInvitation service="post-handover" />
    </BusinessPage>
  );
}
