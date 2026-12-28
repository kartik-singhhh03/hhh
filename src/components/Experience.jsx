import { Link } from "react-router-dom";
import Reveal from "./Reveal";
import Trust from "./Trust";

/** Who the company is, in a few words beside two photos of its homes. */
export default function Experience() {
  return (
    <section className="experience-section" id="experience" aria-labelledby="experience-title">
      <div className="container">
        <div className="experience-wrap">
          <div className="experience-text">
            <h2 className="intro-title" id="experience-title">
              <span>Exceptional stays.</span> <span>Thoughtfully managed.</span>
            </h2>
            <p className="intro-text">Discover thoughtfully managed holiday homes in Ras Al Khaimah, designed for memorable stays and effortless ownership.</p>
            <div className="intro-links">
              <Link to="/search" className="btn-primary-dark">Explore Our Homes</Link>
              <Link to="/property-owners" className="btn-outline">For Property Owners</Link>
            </div>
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
