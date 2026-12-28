import { Link } from "react-router-dom";
import Reveal from "./Reveal";
import Trust from "./Trust";

/** Who the company is, in one large statement beside two of its homes. */
export default function Experience() {
  return (
    <section className="experience-section" id="experience" aria-labelledby="experience-title">
      <div className="container">
        <div className="experience-wrap">
          <div className="experience-text">
            <h2 className="statement" id="experience-title">
              Holiday Home Host manages holiday homes in Ras Al Khaimah, for guests who are looking for a place to stay and for owners who want their property looked after.
            </h2>
            <Link to="/about" className="btn-outline">About us</Link>
          </div>
          <div className="experience-photos">
            <Reveal className="experience-photo">
              <img src="/pacific-apt-2.webp" alt="Living room with a sofa, dining table and wide windows towards the sea" width={1600} height={1200} loading="lazy" decoding="async" />
            </Reveal>
            <img className="experience-photo-small" src="/balcony-view.webp" alt="View from a balcony past curved buildings to the sea" width={1280} height={578} loading="lazy" decoding="async" />
          </div>
        </div>
        <Trust />
      </div>
    </section>
  );
}
