import { useEffect, useId, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { checkEnquiry, ENQUIRY_FORMS } from "../../lib/shared/enquiry.mjs";
import { formatPhone, getApprovedBusinessValue } from "../config/business";
import { readPrefill } from "../content/enquiryLinks";
import { isPublished, PRIVACY_POLICY as PRIVACY } from "../content/legalPages";
import { useProperties } from "../context/PropertiesProvider";
import { publicTitle } from "../lib/propertyDisplay";
import "./EnquiryForm.css";

const PHONE = getApprovedBusinessValue("publicPhone");

const EMAIL = getApprovedBusinessValue("generalEmail");

const NOT_SENT = "We could not confirm that your message was sent. Please try again, or call us.";
const NOT_AVAILABLE = `Your message was not sent, because our enquiry form is temporarily unavailable. Your text is still here. You can also call us on ${formatPhone(PHONE)}.`;
const TOO_MANY = "You have sent several messages in a short time. Please wait a few minutes, or call us.";

function describeError(field, problem) {
  if (problem === "too_long") return `Please use at most ${field.max} characters.`;
  if (problem === "required") return field.type === "select" ? "Please choose an option." : field.type === "textarea" ? "Please enter a message." : `Please enter your ${field.label.toLowerCase()}.`;
  return field.type === "email" ? "Please enter a valid email address." : field.type === "tel" ? "Please enter a valid phone number, or leave this empty." : "Please check this field.";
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

function Field({ field, id, value, error, onChange, homes }) {
  if (field.type === "home" && homes.length === 0) return null;
  const options = field.type === "home" ? homes : field.options;
  const common = {
    id, name: field.name, "aria-invalid": error ? true : undefined, "aria-describedby": error ? `${id}-error` : undefined,
  };
  const label = <>{field.label}{field.required ? null : <span className="enquiry-optional"> (optional)</span>}</>;
  const message = error ? <p className="enquiry-error" id={`${id}-error`}>{describeError(field, error)}</p> : null;

  if (field.type === "checkboxes") {
    const chosen = value ?? [];
    return (
      <fieldset className="enquiry-field enquiry-field--wide" {...common} name={undefined}>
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
  const control = { ...common, value: value ?? "", required: field.required, onChange: (e) => onChange(e.target.value) };
  return (
    <div className={`enquiry-field${field.type === "textarea" ? " enquiry-field--wide" : ""}`}>
      <label htmlFor={id}>{label}</label>
      {options ? (
        <select {...control}>
          <option value="">Please choose</option>
          {options.map((option) => <option key={option}>{option}</option>)}
        </select>
      ) : field.type === "textarea" ? (
        <textarea {...control} rows={5} maxLength={field.max} />
      ) : (
        <input {...control} type={field.type ?? "text"} maxLength={field.max} autoComplete={field.autoComplete} />
      )}
      {message}
    </div>
  );
}

/**
 * Sends an enquiry through /api/enquiry. It says "sent" only when the server
 * confirms it, and shows no form at all when nothing could be delivered.
 *
 * @param {{ kind: "contact" | "owner" | "partner" }} props
 */
export default function EnquiryForm({ kind }) {
  const [status, setStatus] = useState("checking"); // checking | unavailable | ready | sending | sent
  const [search] = useSearchParams();
  const { properties } = useProperties();
  const [typed, setTyped] = useState({});
  // What the link to this page already says, for example the home. Every choice can be changed.
  const values = { ...readPrefill(kind, search, properties), ...typed };
  const [confirmation, setConfirmation] = useState(false);
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState(null);
  const attempt = useRef(null); // ID and time of one message; a second try keeps both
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
    attempt.current = null; // a changed message is a new message
    setTyped((previous) => ({ ...previous, [name]: value }));
    setErrors((previous) => Object.fromEntries(Object.entries(previous).filter(([key]) => key !== name)));
    setProblem(null);
  };

  const showErrors = (found) => {
    setErrors(found);
    setProblem("Please check the marked fields.");
    const first = fields.find((field) => found[field.name]);
    form.current?.elements[first?.name]?.focus?.();
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy.current) return undefined;
    const checked = checkEnquiry(kind, values);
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
        body: JSON.stringify({ kind, ...attempt.current, fields: checked.values, website: form.current.elements.website.value }),
      });
      answer = await response.json();
    } catch {
      // Handled below: anything but a clear "accepted" counts as not sent.
    }
    busy.current = false;
    if (response?.ok && answer?.accepted === true) {
      setTyped({});
      attempt.current = null;
      setConfirmation(answer.confirmation === true);
      return setStatus("sent");
    }
    setStatus("ready"); // everything typed stays in the form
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
      <div className="enquiry-status" role="status" ref={outcome} tabIndex={-1}>
        <p><strong>Thank you. Your message has been sent.</strong></p>
        <p>Our team will reply to the email address you gave.</p>
        {confirmation ? <p>We have also sent a confirmation to that address. If you cannot find it, please look in your spam folder.</p> : null}
      </div>
    );
  }

  const sending = status === "sending";
  return (
    <form className="enquiry-form" ref={form} onSubmit={submit} noValidate aria-busy={sending}>
      {fields.map((field) => (
        <Field
          key={field.name} field={field} id={`${formId}-${field.name}`} value={values[field.name]} error={errors[field.name]} homes={properties.map(publicTitle)}
          onChange={(value) => change(field.name, value)}
        />
      ))}
      {/* Hidden from people. Automatic form fillers complete it. */}
      <div className="enquiry-trap" aria-hidden="true">
        <label>Website<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <div className="enquiry-field--wide">
        <div aria-live="polite">{problem ? <p className="enquiry-error enquiry-problem">{problem}</p> : null}</div>
        {isPublished(PRIVACY) ? <p className="enquiry-privacy">How we use your information: <Link to={PRIVACY.path}>{PRIVACY.title}</Link></p> : null}
        <button type="submit" className="btn-primary-dark" disabled={sending}>{sending ? "Sending…" : "Send enquiry"}</button>
      </div>
    </form>
  );
}
