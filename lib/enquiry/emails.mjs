import { formatPhone, getApprovedBusinessValue } from "../../src/config/business.js";
import { formatContactDate, formatSlot } from "../shared/contactTime.mjs";
import { categoryOf, ENQUIRY_FORMS, isForReservations } from "../shared/enquiry.mjs";
import { NO_HOME_LABEL } from "../shared/noHome.mjs";
import { formatInternational } from "../shared/phone.mjs";

/*
 * The two emails of an enquiry. Both have a plain text and an HTML version. Colours are
 * the site's own. No pictures and no outside links, so nothing is blocked or tracked.
 */
const NAVY = "#15333B";
const TEAL = "#23626D";
const TEXT = "#202426";
const SAND = "#F7F7E9";
const LINE = "#E7E1D3";

/** What a visitor typed is always shown as text, never as markup. */
export const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

const formatTime = (iso) =>
  `${new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Dubai" }).format(new Date(iso))} (UAE time)`;

/** The home in the words of Lodgify's own list. The browser sends only its number. */
function describeHome(home) {
  if (!home) return NO_HOME_LABEL;
  if (home.unchecked) return `Listing number ${home.unchecked} (not checked, because the property list could not be reached)`;
  return [home.title, home.area].filter(Boolean).join(", ");
}

const SHOWN = {
  phone: ({ phone }) => formatInternational(phone),
  date: ({ date }) => `${formatContactDate(date)} (UAE date, a wish and not an appointment)`,
  time: ({ time }) => `${formatSlot(time)}${time === "any" ? "" : " (UAE time)"}`,
  consent: () => "Given (we may use the information to answer this enquiry)",
};

/** [label, value] of everything the visitor filled in, in the order of the form. The message has its own place. */
const details = ({ kind, values, home }) =>
  ENQUIRY_FORMS[kind]
    .filter(({ name }) => values[name] !== undefined && name !== "message" && name !== "topic")
    .map(({ name, label }) => [label.replace(/\?$/, ""), name === "home" ? describeHome(home) : SHOWN[name]?.(values) ?? [values[name]].flat().join(", ")]);

function layout({ title, body, footer }) {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:0;background:${SAND};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${SAND};"><tr><td align="center" style="padding:28px 14px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border:1px solid ${LINE};">
<tr><td style="padding:26px 32px;background:${NAVY};font-family:Georgia,serif;font-size:22px;line-height:1.3;color:#FFFFFF;">Holiday Home Host</td></tr>
<tr><td style="padding:32px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:${TEXT};">
<h1 style="margin:0 0 18px;font-family:Georgia,serif;font-size:26px;font-weight:400;line-height:1.25;color:${NAVY};">${escapeHtml(title)}</h1>
${body}
</td></tr>
<tr><td style="padding:18px 32px;border-top:1px solid ${LINE};font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:${TEXT};">${footer}</td></tr>
</table></td></tr></table></body></html>`;
}

const row = ([label, value]) =>
  `<tr><td style="padding:9px 16px 9px 0;border-bottom:1px solid ${LINE};font-size:14px;color:${TEAL};vertical-align:top;width:38%;">${escapeHtml(label)}</td><td style="padding:9px 0;border-bottom:1px solid ${LINE};color:${NAVY};vertical-align:top;word-break:break-word;">${escapeHtml(value)}</td></tr>`;

/** Questions about a home or a stay go to the reservations mailbox, everything else to the general one. */
export const recipientFor = (kind, values, settings) => (isForReservations(kind, values) ? settings.bookingsTo : settings.to);

const table = (rows, style = "") =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="${style}border-top:1px solid ${LINE};">${rows.map(row).join("")}</table>`;
const paragraph = (text) => `<p style="margin:0 0 14px;">${escapeHtml(text)}</p>`;

/** For the company's mailbox. "Reply" goes to the visitor. */
export function businessEmail({ kind, values, home = null, reference, submittedAt, source, settings }) {
  const category = categoryOf(kind, values);
  const rows = [
    ["Reference", reference], ["Enquiry", category], ...(submittedAt ? [["Submitted", formatTime(submittedAt)]] : []),
    ...details({ kind, values, home }), ...(source ? [["Sent from page", source]] : []),
  ];
  const message = values.message ?? "";
  return {
    to: [recipientFor(kind, values, settings)], reply_to: values.email, subject: `${category}${home?.title ? `, ${home.title}` : ""} (${reference})`,
    text: [...rows.map(([label, value]) => `${label}: ${value}`), ...(message ? ["", "Notes:", message] : []), "", "Reply to this email to answer the visitor."].join("\n"),
    html: layout({
      title: category,
      body: `${table(rows)}${
        message ? `<p style="margin:24px 0 6px;font-size:14px;color:${TEAL};">Notes</p><div style="padding:16px 18px;background:${SAND};color:${NAVY};white-space:pre-wrap;word-break:break-word;">${escapeHtml(message)}</div>` : ""}`,
      footer: "Sent by the enquiry form of holidayhomehost.ae. Reply to this email to answer the visitor.",
    }),
  };
}

/**
 * For the visitor. It repeats nothing that was typed into the form: anyone can enter
 * another person's address there, and must not be able to send them words of their own.
 * It promises no time for an answer, and it is never a booking confirmation.
 */
export function visitorEmail({ kind, values, reference, settings }) {
  const about = categoryOf(kind, values);
  const mailbox = recipientFor(kind, values, settings);
  const opening = ["Thank you for contacting Holiday Home Host.", "Your enquiry has been received. Our team will review your request."];
  const rows = [["Reference", reference], ["Your enquiry", about]];
  const closing = [
    ...(isForReservations(kind, values) ? ["This email is not a booking confirmation. A stay is reserved only when Lodgify, our booking platform, confirms it."] : []),
    "The contact date and time you chose are a preference, not a confirmed appointment.",
    "If you would like to add something, reply to this email or use the contact details below.",
  ];
  const contact = [
    ["Phone", [getApprovedBusinessValue("publicPhone"), getApprovedBusinessValue("secondaryPhone")].filter(Boolean).map(formatPhone).join(" or ")],
    ["Email", mailbox],
  ];
  const note = "You receive this email because this address was entered in the enquiry form of holidayhomehost.ae. If that was not you, you can ignore it.";
  const lines = (pairs) => pairs.map(([label, value]) => `${label}: ${value}`).join("\n");
  return {
    to: [values.email], reply_to: mailbox, subject: "We've received your enquiry — Holiday Home Host",
    text: [...opening, lines(rows), ...closing, lines(contact), "Holiday Home Host", note].join("\n\n"),
    html: layout({
      title: "We've received your enquiry",
      body: `${opening.map(paragraph).join("")}${table(rows, "margin:6px 0 20px;")}${closing.map(paragraph).join("")}${table(contact, "margin:6px 0 0;")}`,
      footer: escapeHtml(note),
    }),
  };
}
