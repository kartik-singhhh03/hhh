import { Link } from "react-router-dom";
import BusinessPage, { CheckList, DiscussLink, OwnerInvitation, Section } from "../components/BusinessPage";
import { FEE_NOTICE, OWNER_COSTS } from "../content/ownerContent";

/* No percentage here: the company has not confirmed one. See docs/BUSINESS_CLAIMS.md. */
export default function Commission() {
  return (
    <BusinessPage
      label="Commission" title="Management Fees and Costs" image="/image-8.webp"
      intro="What to discuss before you decide, so that you know which costs to expect."
      actions={<DiscussLink className="btn-primary" />}
    >
      <Section id="management-fee" title="The Management Fee"><p>{FEE_NOTICE}</p></Section>
      <Section id="owner-costs" title="Costs to Ask About" intro="Running a holiday home involves more than a management fee. Not every cost applies to every property. Ask us which of these apply to yours, and who pays them." soft>
        <div className="check-list--two"><CheckList items={OWNER_COSTS} /></div>
      </Section>
      <Section id="before-you-agree" title="Before You Agree">
        <CheckList items={["Which services are included in the scope", "Which costs are separate from the management fee", "How expenses are approved and reported", "How and when payments are made", "How the arrangement can be changed or ended"]} />
      </Section>
      <OwnerInvitation secondary={<Link to="/roi-calculator" className="btn-outline btn-outline--light">Use the revenue estimator</Link>} />
    </BusinessPage>
  );
}
