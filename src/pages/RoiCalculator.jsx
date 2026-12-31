import { useState } from "react";
import { Link } from "react-router-dom";
import BusinessPage, { CheckList, OwnerInvitation, Section } from "../components/BusinessPage";
import { OWNER_COSTS } from "../content/ownerContent";
import { DAYS_PER_MONTH, estimate, numberProblem, readNumber } from "../lib/estimate";

const aed = (amount) => (amount === null ? "–" : `${amount < 0 ? "−" : ""}AED ${Math.abs(Math.round(amount)).toLocaleString("en-US")}`);

const FIELDS = [
  { name: "rate", max: 1_000_000, label: "Average nightly rate (AED)" },
  { name: "occupancy", max: 100, label: "Nights booked, as a percentage of the month" },
  { name: "fee", max: 100, label: "Management fee you have agreed, as a percentage of revenue" },
  { name: "costs", max: 100_000_000, label: "All your other monthly costs (AED)" },
];

export default function RoiCalculator() {
  const [input, setInput] = useState({ rate: "", occupancy: "", fee: "", costs: "" });
  const [unreadable, setUnreadable] = useState({});
  const set = (name) => ({ target: { value, validity } }) => {
    setInput((previous) => ({ ...previous, [name]: value }));
    // The browser gives an empty value for text such as "1-2", and says so here.
    setUnreadable((previous) => ({ ...previous, [name]: validity?.badInput === true }));
  };
  const figure = Object.fromEntries(FIELDS.map(({ name, max }) => [name, readNumber(input[name], max)]));
  const { revenue, yearlyRevenue, fee, result, yearlyResult } = estimate({ rate: figure.rate, occupancy: figure.occupancy, feePercent: figure.fee, costs: figure.costs });

  return (
    <BusinessPage
      label="ROI Calculator" title="Rental Revenue Estimator" image="/image-7.webp"
      intro="A simple calculation with your own figures. It is not a forecast, an offer or a promise of income."
    >
      <Section id="estimator" title="Enter Your Own Figures" intro="We do not suggest a rate or an occupancy, because results differ from property to property.">
        <div className="estimate">
          <div>
            {FIELDS.map(({ name, max, label }) => {
              const problem = numberProblem(input[name], max, { unreadable: unreadable[name] });
              return (
                <div className="estimate-field" key={name}>
                  <label>
                    {label}
                    <input
                      type="number" inputMode="decimal" min="0" max={max} step="any" value={input[name]} onChange={set(name)} aria-invalid={problem ? true : undefined}
                      aria-describedby={[problem && `${name}-problem`, name === "costs" && "cost-hint"].filter(Boolean).join(" ") || undefined}
                    />
                  </label>
                  {problem ? <p className="estimate-problem" id={`${name}-problem`} role="alert">{problem}</p> : null}
                </div>
              );
            })}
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
