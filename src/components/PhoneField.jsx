import { DEFAULT_COUNTRY, listCountries, readPhone } from "../../lib/shared/phone.mjs";
import { FLAG_ORDER } from "../content/flagOrder";
import Picker from "./Picker";

const ROWS = Math.ceil(FLAG_ORDER.length / 16);
const POSITION = new Map(FLAG_ORDER.map((code, i) => [code, `${((i % 16) / 15) * 100}% ${(Math.floor(i / 16) / (ROWS - 1)) * 100}%`]));
const Flag = ({ code }) => <span className="flag" style={{ backgroundPosition: POSITION.get(code) }} aria-hidden="true" />;

const COUNTRIES = listCountries().map(({ code, name, dial }) => ({ value: code, label: name, note: dial, search: code, mark: <Flag code={code} />, dial }));

export const NO_PHONE = { country: DEFAULT_COUNTRY, text: "" };

/** The number to send: international when it is valid, otherwise as typed, so that the check can name the mistake. */
export const phoneToSend = ({ country, text }) => readPhone(text, country)?.e164 ?? text.trim();

/** Country with its flag and dial code, and the number. `value`: { country, text } */
export default function PhoneField({ id, labelId, value, onChange, invalid, describedBy, required, autoComplete }) {
  const { dial, label } = COUNTRIES.find((country) => country.value === value.country);
  return (
    <div className="phone-field">
      <span id={`${id}-country-label`} hidden>Country code</span>
      <Picker
        id={`${id}-country`} labelId={`${id}-country-label`} options={COUNTRIES} value={value.country} searchLabel="Search country or code" empty="No country found."
        shown={<span className="phone-country"><Flag code={value.country} />{dial}<span className="visually-hidden"> {label}</span></span>}
        onChange={(country) => onChange({ ...value, country })}
      />
      <input
        id={id} name="phone" type="tel" inputMode="tel" autoComplete={autoComplete} maxLength={30} required={required} value={value.text}
        aria-labelledby={labelId} aria-invalid={invalid ? true : undefined} aria-describedby={describedBy}
        onChange={(event) => onChange({ ...value, text: event.target.value })}
        onBlur={() => {
          // A pasted or filled-in "+971 …" brings its own country.
          const found = value.text.trim().startsWith("+") && readPhone(value.text, value.country);
          if (found && found.country !== value.country) onChange({ ...value, country: found.country });
        }}
      />
    </div>
  );
}
