import { Link } from "react-router-dom";
import GuestPage from "../components/GuestPage";

export default function NotFound() {
  return (
    <GuestPage label="Page Not Found" title="We couldn’t find this page" intro="The address may have changed, or it may contain a typing mistake.">
      <section className="guest-section">
        <div className="container"><Link to="/" className="btn-primary-dark">Go to the homepage</Link></div>
      </section>
    </GuestPage>
  );
}
