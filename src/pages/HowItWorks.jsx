import Accordion from "../components/Accordion";
import BusinessPage, { DiscussLink, OwnerInvitation, OwnerJourney, Section, ServicesLink } from "../components/BusinessPage";
import { OWNER_FAQ } from "../content/ownerContent";

export default function HowItWorks() {
  return (
    <BusinessPage
      label="How It Works" title="From First Enquiry to Ongoing Management" image="/image-6.webp"
      intro="Six steps for property owners, with a clear agreement before any work starts."
      actions={<><DiscussLink className="btn-primary" /><ServicesLink className="btn-outline btn-outline--light" /></>}
    >
      <OwnerJourney />
      <Section id="owner-questions" title="Questions From Owners" soft><Accordion items={OWNER_FAQ} /></Section>
      <OwnerInvitation />
    </BusinessPage>
  );
}
