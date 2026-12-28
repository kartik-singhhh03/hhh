import { useMemo, useState } from "react";
import { HomeChoices } from "../components/GuestPage";
import Lightbox from "../components/Lightbox";
import Photo from "../components/Photo";
import { PropertiesEmpty, PropertiesError } from "../components/PropertyStates";
import { useProperties } from "../context/PropertiesProvider";
import { listAreas, publicTitle } from "../lib/propertyDisplay";
import "./GalleryPage.css";

/** "All", then each area and each property that has photos. */
function buildFilters(properties) {
  const withPhotos = properties.filter((property) => property.photos.length > 0);
  const areas = listAreas(withPhotos);
  return [
    { id: "all", label: "All photos", match: () => true },
    ...(areas.length > 1 ? areas.map((area) => ({ id: `area:${area}`, label: area, match: ({ property }) => property.city === area })) : []),
    ...(withPhotos.length > 1
      ? withPhotos.map((home) => ({ id: `property:${home.id}`, label: publicTitle(home), match: ({ property }) => property.id === home.id }))
      : []),
  ];
}

/** Every photo of every property, straight from Lodgify. */
export default function GalleryPage() {
  const { status, properties, reload } = useProperties();
  const [activeFilter, setActiveFilter] = useState("all");
  const [open, setOpen] = useState(null);
  const all = useMemo(() => properties.flatMap((property) => property.photos.map((_, index) => ({ property, index }))), [properties]);
  const filters = useMemo(() => buildFilters(properties), [properties]);
  const current = filters.find((filter) => filter.id === activeFilter) ?? filters[0];
  const shown = all.filter(current.match);

  return (
    <main className="gp-page">
      <header className="guest-hero">
        <div className="container">
          <div>
            <h1>Property Gallery</h1>
            <p>Look around our holiday homes before your visit.</p>
          </div>
        </div>
        {properties[0]?.photos.length > 1 ? <Photo property={properties[0]} index={1} sizes="(max-width: 760px) 100vw, 42vw" eager className="guest-hero-photo" /> : null}
      </header>

      <section className="guest-section" aria-label="Photos">
        <div className="container">
          {all.length > 0 ? (
            <div className="gp-filters" role="group" aria-label="Show photos of">
              {filters.map((filter) => (
                <button type="button" key={filter.id} className="gp-filter-btn" onClick={() => setActiveFilter(filter.id)} aria-pressed={current.id === filter.id}>
                  {filter.label}
                </button>
              ))}
            </div>
          ) : null}
          {status === "loading" ? <div className="gp-filters gp-filters--loading" /> : null}
          {status === "loading" ? (
            <div className="gp-grid" role="status" aria-busy="true" aria-label="Loading photos">
              {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="property-skeleton property-skeleton--image" />)}
            </div>
          ) : status === "error" ? <PropertiesError onRetry={reload} />
            : properties.length === 0 ? <PropertiesEmpty />
              : shown.length === 0 ? <p>Photos are coming soon.</p> : (
                <div className="gp-grid">
                  {shown.map(({ property, index }, i) => (
                    <button type="button" className="gp-card" key={`${property.id}:${property.photos[index].url}`} onClick={() => setOpen(i)} aria-label={`Open photo ${i + 1}: ${publicTitle(property)}`}>
                      <Photo property={property} index={index} sizes="(max-width: 900px) 50vw, 400px" />
                    </button>
                  ))}
                </div>
              )}
        </div>
      </section>

      {properties.length > 0 ? (
        <section className="guest-section guest-section--soft" aria-labelledby="gallery-stay-title">
          <div className="container">
            <h2 id="gallery-stay-title">Found a home you like?</h2>
            <HomeChoices />
          </div>
        </section>
      ) : null}
      {open !== null ? <Lightbox items={shown} current={open} onChange={setOpen} onClose={() => setOpen(null)} /> : null}
    </main>
  );
}
