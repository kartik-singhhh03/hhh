import { ENQUIRY_FORMS, ENQUIRY_NAMES } from "../shared/enquiry.mjs";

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

/** [label, value] of everything the visitor filled in, in the order of the form. */
const details = (kind, values) =>
  ENQUIRY_FORMS[kind].filter(({ name }) => values[name] !== undefined && name !== "message").map(({ name, label }) => [label, [values[name]].flat().join(", ")]);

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

const BOOKING_TOPIC = "Booking a Stay";

/** Questions about a stay go to the reservations mailbox, everything else to the general one. */
export const recipientFor = ({ topic }, settings) => (topic === BOOKING_TOPIC ? settings.bookingsTo : settings.to);

/** For the company's mailbox. "Reply" goes to the visitor. */
export function businessEmail({ kind, values, submittedAt, settings }) {
  const category = values.topic ?? ENQUIRY_NAMES[kind];
  const subject = [ENQUIRY_NAMES[kind], values.topic, values.home].filter(Boolean).join(": ");
  const rows = [["Enquiry", ENQUIRY_NAMES[kind]], ...(submittedAt ? [["Submitted", formatTime(submittedAt)]] : []), ...details(kind, values)];
  const message = values.message ?? "";
  return {
    to: [recipientFor(values, settings)], reply_to: values.email, subject,
    text: [...rows.map(([label, value]) => `${label}: ${value}`), ...(message ? ["", "Message:", message] : []), "", "Reply to this email to answer the visitor."].join("\n"),
    html: layout({
      title: category,
      body: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${LINE};">${rows.map(row).join("")}</table>${
        message ? `<p style="margin:24px 0 6px;font-size:14px;color:${TEAL};">Message</p><div style="padding:16px 18px;background:${SAND};color:${NAVY};white-space:pre-wrap;word-break:break-word;">${escapeHtml(message)}</div>` : ""}`,
      footer: "Sent by the enquiry form of holidayhomehost.ae. Reply to this email to answer the visitor.",
    }),
  };
}

/**
 * For the visitor. It repeats nothing that was typed into the form: anyone can enter
 * another person's address there, and must not be able to send them words of their own.
 * It promises no time for an answer.
 */
export function visitorEmail({ kind, values, phone, settings }) {
  const about = values.topic ?? ENQUIRY_NAMES[kind];
  const lines = [
    "Thank you for contacting Holiday Home Host.",
    "We have received your enquiry, and our team will look at it.",
    ...(kind === "contact" && values.topic === BOOKING_TOPIC ? ["This email is not a booking confirmation. A stay is reserved only when Lodgify, our booking platform, confirms it."] : []),
    `If you would like to add something, reply to this email or call us on ${phone}.`,
  ];
  const note = "You receive this email because this address was entered in the enquiry form of holidayhomehost.ae. If that was not you, you can ignore it.";
  return {
    to: [values.email], reply_to: recipientFor(values, settings), subject: "We have received your enquiry",
    text: [...lines.slice(0, 2), `Your enquiry: ${about}`, ...lines.slice(2), "Holiday Home Host", note].join("\n\n"),
    html: layout({
      title: "We have received your enquiry",
      body: `${lines.slice(0, 2).map((line) => `<p style="margin:0 0 14px;">${escapeHtml(line)}</p>`).join("")}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 20px;border-top:1px solid ${LINE};">${row(["Your enquiry", about])}</table>
${lines.slice(2).map((line) => `<p style="margin:0 0 14px;">${escapeHtml(line)}</p>`).join("")}<p style="margin:22px 0 0;color:${NAVY};">Holiday Home Host</p>`,
      footer: escapeHtml(note),
    }),
  };
}
