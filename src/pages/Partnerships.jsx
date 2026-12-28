import { Link } from "react-router-dom";
import BusinessPage, { PartnerEnquiry, Section } from "../components/BusinessPage";
import { partnerLink } from "../content/enquiryLinks";

const Contact = ({ type }) => <div className="guest-actions"><Link to={partnerLink(type)} className="btn-primary-dark">Contact us about working together</Link></div>;

/* Commission rates, partner names, success stories and contract terms wait for approval. */
export default function Partnerships() {
  return (
    <BusinessPage label="Partnerships" title="Working With Holiday Home Host" image="/image-3.webp" intro="For businesses that would like to discuss working together in Ras Al Khaimah.">
      <Section id="who" title="Who We Would Like to Hear From">
        <ul className="guest-cards guest-cards--three">
          <li><h3>Real estate agencies</h3><p>For clients who need holiday home management after they buy.</p><p><Link to="/real-estate-agencies">Information for real estate agencies</Link></p></li>
          <li><h3>Travel businesses</h3><p>For guests who are looking for a holiday home in Ras Al Khaimah.</p></li>
          <li><h3>Local service providers</h3><p>For services that owners and guests need.</p></li>
        </ul>
      </Section>
      <Section id="arrangements" title="How Arrangements Are Made" intro="We discuss each case individually. Any arrangement and its terms are agreed in writing." />
      <PartnerEnquiry />
    </BusinessPage>
  );
}

export function PartnershipAgreements() {
  return (
    <BusinessPage label="Partnerships" title="Partnership Agreements" image="/image-3.webp" intro="How the terms of working together are agreed.">
      <Section id="terms" title="Terms Are Agreed Individually" intro="The scope, payment, duration and ending of an arrangement are set out in a written agreement between both parties. This page does not contain those terms.">
        <p>We recommend that you take independent advice before you sign any agreement.</p>
        <Contact />
      </Section>
    </BusinessPage>
  );
}

export function RealEstateAgencies() {
  return (
    <BusinessPage label="Partnerships" title="For Real Estate Agencies" image="/image-6.webp" intro="Support for clients who want to use their property as a holiday home.">
      <Section id="clients" title="How We Can Support Your Clients" intro="After a purchase, owners often need help with handover, setup and management. We can discuss their property with them directly.">
        <div className="guest-actions"><Link to="/post-handover-services" className="btn-outline">Post-handover services</Link><Link to="/services" className="btn-outline">Management services</Link></div>
      </Section>
      <Section id="agency-terms" title="Working Together" intro="Any referral arrangement is discussed individually and agreed in writing." soft><Contact type="agency" /></Section>
    </BusinessPage>
  );
}
