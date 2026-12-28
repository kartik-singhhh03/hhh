import GuestPage from "../components/GuestPage";
import { isPublished } from "../content/legalPages";
import NotFound from "./NotFound";

/** Shows a legal page only when its approved text exists. */
export default function LegalPage({ page }) {
  if (!isPublished(page)) return <NotFound />;
  return (
    <GuestPage label="Legal" title={page.title} intro={page.description}>
      {page.body.map(({ heading, paragraphs }) => (
        <section className="guest-section" key={heading}>
          <div className="container"><h2>{heading}</h2>{paragraphs.map((text) => <p key={text}>{text}</p>)}</div>
        </section>
      ))}
    </GuestPage>
  );
}
