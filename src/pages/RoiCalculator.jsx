import { useState } from "react";
import { Link } from "react-router-dom";
import BusinessPage, { CheckList, OwnerInvitation, Section } from "../components/BusinessPage";
import { OWNER_COSTS } from "../content/ownerContent";
import { DAYS_PER_MONTH, estimate, readNumber } from "../lib/estimate";

const aed = (amount) => (amount === null ? "–" : `${amount < 0 ? "−" : ""}AED ${Math.abs(Math.round(amount)).toLocaleString("en-US")}`);

export default function RoiCalculator() {
  const [input, setInput] = useState({ rate: "", occupancy: "", fee: "", costs: "" });
  const set = (name) => (event) => setInput((previous) => ({ ...previous, [name]: event.target.value }));
  const { revenue, yearlyRevenue, fee, result, yearlyResult } = estimate({
    rate: readNumber(input.rate, 1_000_000), occupancy: readNumber(input.occupancy, 100),
    feePercent: readNumber(input.fee, 100), costs: readNumber(input.costs, 100_000_000),
  });

  return (
    <BusinessPage
      label="ROI Calculator" title="Rental Revenue Estimator" image="/image-7.webp"
      intro="A simple calculation with your own figures. It is not a forecast, an offer or a promise of income."
    >
      <Section id="estimator" title="Enter Your Own Figures" intro="We do not suggest a rate or an occupancy, because results differ from property to property.">
        <div className="estimate">
          <div>
            <label>Average nightly rate (AED)<input type="number" inputMode="decimal" min="0" value={input.rate} onChange={set("rate")} /></label>
            <label>Nights booked, as a percentage of the month<input type="number" inputMode="decimal" min="0" max="100" value={input.occupancy} onChange={set("occupancy")} /></label>
            <label>Management fee, as a percentage of revenue<input type="number" inputMode="decimal" min="0" max="100" value={input.fee} onChange={set("fee")} /></label>
            <label>All your other monthly costs (AED)<input type="number" inputMode="decimal" min="0" value={input.costs} onChange={set("costs")} aria-describedby="cost-hint" /></label>
            <p id="cost-hint">Include every other cost from the list below. Use the fee that you have agreed for your property.</p>
          </div>
          <output aria-live="polite">
            <dl>
              <dt>Estimated monthly revenue, before all costs</dt><dd>{aed(revenue)}</dd>
              <dt>Estimated yearly revenue, before all costs</dt><dd>{aed(yearlyRevenue)}</dd>
              <dt>Monthly management fee</dt><dd>{aed(fee)}</dd>
              <dt>Estimated monthly result, after the fee and the costs you entered</dt><dd>{aed(result)}</dd>
              <dt>Estimated yearly result, after the fee and the costs you entered</dt><dd>{aed(yearlyResult)}</dd>
            </dl>
          </output>
        </div>
      </Section>
      <Section id="cost-list" title="Costs to Include" intro="An estimate that leaves out costs looks better than reality. Check each of these for your property." soft>
        <div className="check-list--two"><CheckList items={OWNER_COSTS} /></div>
        <p>Management fees are confirmed for each property. See <Link to="/commission">management fees and costs</Link>.</p>
      </Section>
      <Section id="method" title="How the Estimate Works">
        <CheckList items={[`Monthly revenue is the nightly rate × ${DAYS_PER_MONTH} days × the share of nights booked.`, "Yearly figures are the monthly figures × 12. They do not reflect high and low seasons.", "The result is the revenue minus the management fee and the other costs that you enter. It stays empty until all four figures are filled in.", "Taxes, financing and the purchase price are not included."]} />
      </Section>
      <OwnerInvitation />
    </BusinessPage>
  );
}
