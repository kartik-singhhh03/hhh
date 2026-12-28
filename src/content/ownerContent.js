/**
 * Text for property owners.
 *
 * No figures, response times, guarantees, licence claims or contract terms may be
 * added here until the company has approved them. tests/business.test.jsx checks this.
 */
export const FEE_NOTICE = "Management fees and service arrangements are discussed and confirmed based on the property and agreed scope of services.";

export const SERVICE_AREAS = [
  {
    id: "management", icon: "home_work", title: "Holiday Home Management",
    summary: "Day-to-day operation of your holiday home, from reservations to housekeeping.",
    text: "We look after the daily work of running a holiday home, within the scope we agree with you.",
    items: ["Day-to-day holiday-home management", "Guest communication and coordination", "Reservation and booking coordination", "Property readiness between stays", "Housekeeping coordination", "Maintenance coordination", "Operational oversight", "Performance monitoring"],
  },
  {
    id: "performance", icon: "monitoring", title: "Revenue and Performance Management",
    summary: "A clear view of how your property performs, and what could be improved.",
    text: "We follow how your property performs and discuss practical steps with you. Results depend on the property, the season and the market. We do not promise a level of income or occupancy.",
    items: ["Rental performance monitoring", "Booking performance reporting", "Revenue reporting", "Occupancy monitoring", "Pricing and market positioning", "Expense visibility", "Operational recommendations"],
  },
  {
    id: "reporting", icon: "description", title: "Owner Reporting",
    summary: "Reporting that shows what came in, what went out, and what needs attention.",
    text: "Good reporting lets you follow your property without being there. We agree with you what your reports cover and when you receive them.",
    items: ["Booking activity", "Revenue", "Management charges", "Operating expenses, where applicable", "Maintenance and property issues", "General performance overview"],
  },
  {
    id: "conversion", icon: "swap_horiz", title: "Long-Term to Short-Term Conversion",
    summary: "Support if you are considering a change from a long-term tenancy to holiday-home use.",
    text: "Not every property is suitable. Permissions, community rules, any current tenancy and the applicable regulations must be checked first. If the change is possible, we can help you plan it.",
    items: ["Review of the property and its current use", "Overview of the permissions to check", "Furnishing and readiness needs", "Coordination of the agreed preparation", "Move to holiday-home management, once approved"],
  },
];

export const POST_HANDOVER_GROUPS = [
  { title: "Receiving Your Property", text: "The first weeks after handover set the condition that everything later is compared with.", items: ["Initial property inspection", "Property condition and readiness assessment", "Property photography and inventory documentation"] },
  { title: "Registrations and Approvals", text: "We coordinate the steps with you. The decision always rests with the responsible authority, provider or community.", items: ["Utility registration coordination", "Community registration coordination", "Holiday-home licensing coordination"] },
  { title: "Furnishing and Setup", text: "If you want your home ready to use, we can coordinate the setup that we agree with you.", items: ["Furnishing coordination", "Turnkey setup coordination"] },
  { title: "Looking After Your Asset", text: "Regular checks help to find problems early and keep a record of the property’s condition.", items: ["Asset protection and condition tracking", "Ongoing property inspections", "Damage and missing-item reporting", "Maintenance coordination", "Monthly owner reporting"] },
];

export const OWNER_JOURNEY = [
  { title: "Initial Enquiry", text: "You tell us about your property and what you need." },
  { title: "Property Assessment", text: "We review the property, its location, its readiness and whether it may be suitable." },
  { title: "Management Discussion", text: "We discuss the scope of service, the management arrangement, expected costs and your requirements." },
  { title: "Property Preparation", text: "Where agreed, we coordinate furnishing, photography, setup, documents and operational readiness." },
  { title: "Listing and Launch", text: "We prepare the property for holiday-home use, subject to the applicable approvals and requirements." },
  { title: "Ongoing Management", text: "We manage the agreed activities and report to you." },
];
export const JOURNEY_NOTE = "Every property is different. The steps, their order and their timing depend on the property, the agreed scope and the approvals that apply.";

export const OWNER_COSTS = ["Management fee", "Booking-platform commissions", "Cleaning", "Maintenance", "Replacements", "Licensing-related expenses", "Utilities", "Furnishing and setup", "Community or service charges", "Other agreed operating expenses"];

export const OWNER_FAQ = [
  { id: "permit", title: "Does my property need approval before it can be a holiday home?", content: { text: "Holiday homes in Ras Al Khaimah must meet the applicable requirements before they receive guests. What is needed depends on the property. We can coordinate the licensing steps with you. The responsible authority makes the decision." } },
  { id: "fees", title: "What does management cost?", content: { text: FEE_NOTICE, links: [{ to: "/commission", label: "About management fees and costs" }] } },
  { id: "own-use", title: "Can I use the property myself?", content: { text: "Tell us how you would like to use your property when we discuss the management arrangement. Your own stays can then be planned from the start." } },
  { id: "payments", title: "When do I receive reports and payments?", content: { text: "The content and timing of reports and payments are part of your management arrangement. We go through them with you before you decide." } },
  { id: "owner-damage", title: "What happens if something is damaged?", content: { text: "Damage and missing items are recorded and reported to you. How repairs and costs are handled is part of the management arrangement." } },
  { id: "overseas", title: "Can you help if I live abroad?", content: { text: "Yes. Support for overseas investors is part of our post-handover services.", links: [{ to: "/post-handover-services", label: "Post-handover services" }] } },
];
