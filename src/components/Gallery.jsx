import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useProperties } from "../context/PropertiesProvider";
import { publicTitle } from "../lib/propertyDisplay";
import Lightbox from "./Lightbox";
import Loop from "./Loop";
import Photo from "./Photo";
import Reveal from "./Reveal";
import Icon from "./Icon";

const SHOWN = 5;
const IN_STRIP = 10;

/** Takes one photo from each property in turn, so all of them are represented. */
function mixPhotos(properties) {
  const longest = Math.max(0, ...properties.map((property) => property.photos.length));
  const mixed = new Map(); // by address, in case two properties share a photo
  // The first two photos of each home are already on its spread above.
  for (const index of [...Array.from({ length: Math.max(0, longest - 2) }, (_, i) => i + 2), 1, 0]) {
    for (const property of properties) {
      const photo = property.photos[index];
      if (photo && !mixed.has(photo.url)) mixed.set(photo.url, { property, index });
    }
  }
  return [...mixed.values()];
}

export default function Gallery() {
  const { properties } = useProperties();
  const mixed = useMemo(() => mixPhotos(properties), [properties]);
  const items = mixed.slice(0, SHOWN);
  const strip = mixed.slice(SHOWN).filter(({ property, index }) => !/bath|toilet/i.test(property.photos[index].caption ?? "")).slice(0, IN_STRIP);
  const [open, setOpen] = useState(null);

  // Decorative section: with no real photos there is nothing honest to show.
  if (items.length === 0) return null;

  return (
    <section className="gallery-section" id="gallery" aria-labelledby="gallery-title">
      <div className="container">
        <div className="head-row">
          <Reveal as="h2" kind="rise" className="section-title" id="gallery-title">Inside our homes</Reveal>
          <Link to="/gallery" className="btn-outline">View full gallery</Link>
        </div>
        <div className="gallery-grid">
          {items.map(({ property, index }, i) => (
            <button type="button" className="gallery-item" key={property.photos[index].url} onClick={() => setOpen(i)} aria-label={`Open photo ${i + 1}: ${publicTitle(property)}`}>
              <Photo property={property} index={index} sizes={i === 0 ? "(max-width: 680px) 100vw, 620px" : "(max-width: 680px) 50vw, 310px"} />
              <Icon name="open_in_full" className="gallery-open" />
            </button>
          ))}
        </div>
      </div>
      {strip.length > 5 ? (
        <Loop className="photo-strip" seconds={120} photos>
          {strip.map(({ property, index }) => <Photo key={property.photos[index].url} property={property} index={index} sizes="420px" alt="" loading="eager" />)}
        </Loop>
      ) : null}
      {open !== null ? <Lightbox items={items} current={open} onChange={setOpen} onClose={() => setOpen(null)} /> : null}
    </section>
  );
}
