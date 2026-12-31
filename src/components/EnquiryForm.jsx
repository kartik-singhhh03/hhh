import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { ANY_TIME, contactDays, formatSlot, isSlotPast, TIME_SLOTS } from "../../lib/shared/contactTime.mjs";
import { checkEnquiry, ENQUIRY_FORMS } from "../../lib/shared/enquiry.mjs";
import { NO_HOME, NO_HOME_LABEL } from "../../lib/shared/noHome.mjs";
import { formatPhone, getApprovedBusinessValue } from "../config/business";
import { readPrefill } from "../content/enquiryLinks";
import { isPublished, PRIVACY_POLICY as PRIVACY } from "../content/legalPages";
import { useProperties } from "../context/PropertiesProvider";
import { publicTitle } from "../lib/propertyDisplay";
import DatePicker from "./DatePicker";
import Icon from "./Icon";
import PhoneField, { NO_PHONE, phoneToSend } from "./PhoneField";
import Picker from "./Picker";
import "./EnquiryForm.css";

const PHONE = getApprovedBusinessValue("publicPhone");
const EMAIL = getApprovedBusinessValue("generalEmail");

const NOT_SENT = "We could not confirm that your enquiry was sent. Everything you entered is still here. Please try again, or call us.";
const NOT_AVAILABLE = `Your enquiry was not sent, because our enquiry form is temporarily unavailable. Everything you entered is still here. You can also call us on ${formatPhone(PHONE)}.`;
const TOO_MANY = "You have sent several enquiries in a short time. Please wait a few minutes, or call us.";

const GROUPS = [
  { id: "you", title: "Your Details" },
  { id: "when", title: "When May We Contact You?", hint: "All times are UAE time. This is your preference. It is not a confirmed appointment or a guaranteed callback." },
  { id: "about", title: "Your Enquiry" },
];
const EXISTING = "Existing Reservation";

const REQUIRED = {
  phone: "Please enter your phone number.", date: "Please choose a date.", time: "Please choose a time.", home: "Please choose a rental, or “General Enquiry”.",
  select: "Please choose an option.", consent: "Please confirm that we may use your information to answer you.",
};
const INVALID = {
  email: "Please enter a valid email address, for example name@example.com.", phone: "This number is not valid for the chosen country. Please check both.",
  home: "This rental is no longer listed. Please choose again.", date: "Please choose a date from the calendar.", time: "Please choose a time from the list.",
};
function describeError(field, problem) {
  if (problem === "too_long") return `Please use at most ${field.max} characters.`;
  if (problem === "past") return field.type === "time" ? "This time has already passed in the UAE. Please choose a later one." : "This date is in the past. Please choose a later one.";
  if (problem === "too_far") return "This date is too far ahead. Please choose an earlier one.";
  if (problem === "required") return REQUIRED[field.type] ?? `Please enter your ${field.label.toLowerCase()}.`;
  return INVALID[field.type] ?? "Please check this field.";
}

function PhoneFallback({ children }) {
  return (
    <div className="enquiry-status" role="status">
      <p>{children}</p>
      <a className="btn-primary-dark" href={`tel:${PHONE}`}>Call {formatPhone(PHONE)}</a>
      <a className="btn-outline" href={`mailto:${EMAIL}`}>Email us</a>
    </div>
  );
}

const isMorning = (slot) => slot < "12:00";
const isEvening = (slot) => slot >= "17:00";
const DAY_PARTS = [
  ["Morning", (slot) => isMorning(slot)], ["Afternoon", (slot) => !isMorning(slot) && !isEvening(slot)], ["Evening", isEvening],
];

/** The browser's own list, which works best on a phone, with the same arrow as the other lists. */
const Select = (props) => <span className="enquiry-select"><select {...props} /><Icon name="keyboard_arrow_down" /></span>;

function TimeSelect({ date, ...control }) {
  const slot = (value) => <option key={value} value={value} disabled={Boolean(date) && isSlotPast(date, value)}>{formatSlot(value)}</option>;
  return (
    <Select {...control}>
      <option value="">Choose a time</option>
      {slot(ANY_TIME)}
      {DAY_PARTS.map(([name, belongs]) => <optgroup key={name} label={name}>{TIME_SLOTS.filter((value) => value !== ANY_TIME && belongs(value)).map(slot)}</optgroup>)}
    </Select>
  );
}

/** Every home that Lodgify lists right now, and one choice for "not sure". */
function HomePicker(props) {
  const { properties, status } = useProperties();
  const options = [
    { value: NO_HOME, label: NO_HOME_LABEL },
    ...properties.map((property) => ({
      value: String(property.id), label: publicTitle(property), note: property.city ?? property.generalLocation ?? undefined,
      mark: property.photos[0] ? <img src={thumbnail(property.photos[0].url)} alt="" width={64} height={48} loading="lazy" decoding="async" /> : null,
    })),
  ];
  return (
    <>
      <Picker {...props} options={options} searchLabel="Search our rentals" placeholder={status === "loading" ? "Loading our rentals…" : "Choose a rental"} empty="No rental found. You can choose “General Enquiry”." />
      {status === "error" ? <p className="enquiry-hint">Our list of rentals could not be loaded. You can still send a general enquiry.</p> : null}
    </>
  );
}
function thumbnail(url) {
  const address = new URL(url);
  if (address.hostname === "l.icdbcdn.com") address.searchParams.set("w", 160);
  return address.href;
}

function Field({ field, id, values, value, error, onChange }) {
  const labelId = `${id}-label`;
  const hintId = field.name === "message" ? `${id}-count` : undefined;
  const describedBy = [error && `${id}-error`, hintId].filter(Boolean).join(" ") || undefined;
  const label = <>{field.label}{field.required ? null : <span className="enquiry-optional"> (optional)</span>}</>;
  const message = error ? <p className="enquiry-error" id={`${id}-error`}>{describeError(field, error)}</p> : null;
  const className = `enquiry-field${field.wide ? " enquiry-field--wide" : ""}`;

  if (field.type === "consent") {
    return (
      <div className="enquiry-field enquiry-field--wide enquiry-consent">
        <label htmlFor={id}>
          <input type="checkbox" id={id} name={field.name} checked={value === true} required aria-invalid={error ? true : undefined} aria-describedby={describedBy} onChange={(e) => onChange(e.target.checked)} />
          <span>
            I agree that Holiday Home Host may use the information I provide to respond to my enquiry.
            {isPublished(PRIVACY) ? <> I have read the <Link to={PRIVACY.path} target="_blank" rel="noopener">{PRIVACY.title}</Link>.</> : null}
          </span>
        </label>
        {message}
      </div>
    );
  }
  if (field.type === "checkboxes") {
    const chosen = value ?? [];
    return (
      <fieldset className={className} aria-invalid={error ? true : undefined} aria-describedby={describedBy}>
        <legend>{label}</legend>
        <div className="enquiry-checks">
          {field.options.map((option) => (
            <label key={option}>
              <input
                type="checkbox" name={field.name} value={option} checked={chosen.includes(option)}
                onChange={(e) => onChange(e.target.checked ? [...chosen, option] : chosen.filter((item) => item !== option))}
              />
              {option}
            </label>
          ))}
        </div>
        {message}
      </fieldset>
    );
  }

  const special = { id, labelId, name: field.name, value, onChange, invalid: Boolean(error), describedBy };
  const plain = {
    id, name: field.name, value: value ?? "", required: field.required, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy, onChange: (e) => onChange(e.target.value),
  };
  const { first, last } = contactDays();
  return (
    <div className={className}>
      <label htmlFor={id} id={labelId}>{label}</label>
      {field.type === "phone" ? <PhoneField {...special} value={value ?? NO_PHONE} required={field.required} autoComplete={field.autoComplete} />
        : field.type === "date" ? <DatePicker {...special} first={first} last={last} />
          : field.type === "home" ? <HomePicker {...special} />
            : field.type === "time" ? <TimeSelect {...plain} date={values.date} />
              : field.type === "select" ? <Select {...plain}><option value="">Please choose</option>{field.options.map((option) => <option key={option}>{option}</option>)}</Select>
                : field.type === "textarea" ? <textarea {...plain} rows={5} maxLength={field.max} placeholder={field.placeholder} />
                  : <input {...plain} type={field.type ?? "text"} maxLength={field.max} autoComplete={field.autoComplete} />}
      {hintId ? <p className="enquiry-count" id={hintId}>{(value ?? "").length.toLocaleString("en-US")} of {field.max.toLocaleString("en-US")} characters</p> : null}
      {message}
    </div>
  );
}

/**
 * Sends an enquiry through /api/enquiry. It says "received" only when the server
 * confirms it, and shows no form at all when nothing could be delivered.
 *
 * @param {{ kind: "contact" | "owner" | "partner" }} props
 */
export default function EnquiryForm({ kind }) {
  const [status, setStatus] = useState("checking"); // checking | unavailable | ready | sending | sent
  const [search] = useSearchParams();
  const { pathname } = useLocation();
  const { properties } = useProperties();
  const [typed, setTyped] = useState({});
  // What the link to this page already says, for example the home. Every choice can be changed.
  const values = { ...readPrefill(kind, search, properties), ...typed };
  const [sent, setSent] = useState(null); // { reference, confirmation }
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState(null);
  const attempt = useRef(null); // ID and time of one enquiry; a second try keeps both
  const outcome = useRef(null);
  const busy = useRef(false); // blocks a second click before the button is disabled
  const form = useRef(null);
  const formId = useId();
  const fields = ENQUIRY_FORMS[kind];

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/enquiry", { headers: { Accept: "application/json" }, cache: "no-store", signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .catch(() => null)
      .then((answer) => {
        if (!controller.signal.aborted) setStatus(answer?.available === true ? "ready" : "unavailable");
      });
    return () => controller.abort();
  }, []);

  // The form gives way to a short message, so the visitor is taken to it.
  useEffect(() => {
    if (status === "sent") outcome.current?.focus();
  }, [status]);

  const change = (name, value) => {
    attempt.current = null; // a changed enquiry is a new enquiry
    setTyped((previous) => ({ ...previous, [name]: value }));
    setErrors((previous) => Object.fromEntries(Object.entries(previous).filter(([key]) => key !== name)));
    setProblem(null);
  };

  const showErrors = (found) => {
    setErrors(found);
    setProblem("Please check the marked fields.");
    const first = fields.find((field) => found[field.name]);
    if (first) document.getElementById(`${formId}-${first.name}`)?.focus();
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy.current) return undefined;
    const checked = checkEnquiry(kind, { ...values, phone: phoneToSend(values.phone ?? NO_PHONE) });
    if (Object.keys(checked.errors).length > 0) return showErrors(checked.errors);

    attempt.current ??= { submissionId: crypto.randomUUID(), submittedAt: new Date().toISOString() };
    busy.current = true;
    setStatus("sending");
    setProblem(null);
    let response = null;
    let answer = null;
    try {
      response = await fetch("/api/enquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ kind, ...attempt.current, source: pathname, fields: checked.values, website: form.current.elements.website.value }),
      });
      answer = await response.json();
    } catch {
      // Handled below: anything but a clear "accepted" counts as not sent.
    }
    busy.current = false;
    if (response?.ok && answer?.accepted === true) {
      setTyped({});
      attempt.current = null;
      setSent({ reference: answer.reference, confirmation: answer.confirmation === true });
      return setStatus("sent");
    }
    setStatus("ready"); // everything entered stays in the form
    if (answer?.error?.code === "ENQUIRY_UNAVAILABLE") return setProblem(NOT_AVAILABLE);
    if (answer?.error?.details?.fields) return showErrors(answer.error.details.fields);
    return setProblem(response?.status === 429 ? TOO_MANY : NOT_SENT);
  };

  if (status === "checking") return <div className="property-skeleton enquiry-loading" role="status" aria-label="Loading form" />;
  if (status === "unavailable") {
    return <PhoneFallback>Our enquiry form is temporarily unavailable. Please call or email us and we will be happy to help.</PhoneFallback>;
  }
  if (status === "sent") {
    return (
      <div className="enquiry-status enquiry-status--sent" role="status" ref={outcome} tabIndex={-1}>
        <Icon name="check_circle" />
        <h3>Thank you for contacting Holiday Home Host.</h3>
        <p>Your enquiry has been received. Our team will review your request.</p>
        {sent.reference ? <p>Your reference: <strong>{sent.reference}</strong></p> : null}
        {sent.confirmation ? <p>We have also sent a confirmation to your email address. If you cannot find it, please look in your spam folder.</p> : null}
      </div>
    );
  }

  const sending = status === "sending";
  const show = (field) => (
    <Field
      key={field.name} field={field} id={`${formId}-${field.name}`} values={values} value={values[field.name]} error={errors[field.name]}
      onChange={(value) => change(field.name, value)}
    />
  );
  return (
    <form className="enquiry-form" ref={form} onSubmit={submit} noValidate aria-busy={sending}>
      {GROUPS.map(({ id, title, hint }) => (
        <fieldset className={`enquiry-group enquiry-group--${id}`} key={id} disabled={sending}>
          <legend className="enquiry-group-title">{title}</legend>
          {hint ? <p className="enquiry-hint enquiry-field--wide">{hint}</p> : null}
          {fields.filter((field) => field.group === id).map(show)}
          {id === "about" && values.topic === EXISTING ? <p className="enquiry-hint enquiry-field--wide">Please add your booking reference to your message, so that we can find your reservation.</p> : null}
        </fieldset>
      ))}
      {/* Hidden from people. Automatic form fillers complete it. */}
      <div className="enquiry-trap" aria-hidden="true">
        <label>Website<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <div className="enquiry-end">
        {fields.filter((field) => field.group === "consent").map(show)}
        <div aria-live="polite">{problem ? <p className="enquiry-error enquiry-problem">{problem}</p> : null}</div>
        <button type="submit" className="btn-primary-dark" disabled={sending}>{sending ? <><span className="enquiry-spinner" aria-hidden="true" />Sending…</> : "Send Enquiry"}</button>
      </div>
    </form>
  );
}
