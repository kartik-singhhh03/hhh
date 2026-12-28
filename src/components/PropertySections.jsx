import { useState } from "react";
import { amenityGroups, sleepingArrangement } from "../lib/propertyDisplay";
import Photo from "./Photo";
import Reveal from "./Reveal";
import Wave from "./Wave";
import Icon from "./Icon";

function RoomPhoto({ property, title, photoIndex, image, onOpen }) {
  if (image) return <Reveal className="pd-room-photo"><img {...image} loading="lazy" decoding="async" /></Reveal>;
  if (photoIndex < 0) return <Wave />;
  return (
    <Reveal className="pd-room-photo">
      <button type="button" onClick={() => onOpen(photoIndex)} aria-label={`Open photo: ${title}`}>
        <Photo property={property} index={photoIndex} sizes="(max-width: 760px) 92vw, 760px" />
      </button>
    </Reveal>
  );
}

/** Rooms with this home's own photos. A room without a photo is shown as text. */
export function PropertyRooms({ property, onOpen }) {
  const { rooms } = property;
  if (rooms.length === 0) return null;
  const sleeping = sleepingArrangement(property);
  return (
    <section className="pd-rooms" aria-labelledby="pd-rooms-title">
      <div className="container">
        <Reveal as="h2" kind="rise" className="pd-section-title" id="pd-rooms-title">Room by room</Reveal>
        <div className="pd-rooms-grid">
          {rooms.map(({ key, title, text, photoIndex, image }) => (
            <article className={`pd-room pd-room--${key}${photoIndex < 0 && !image ? " pd-room--text" : ""}`} key={key}>
              <RoomPhoto property={property} title={title} photoIndex={photoIndex} image={image} onOpen={onOpen} />
              <div className="pd-room-text">
                <h3>{title}</h3>
                <p>{text}</p>
                {key === "bedroom" && sleeping ? (
                  <p className="pd-room-beds"><Icon name="bed" />Beds in this home: {sleeping}</p>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* Icon for each amenity category that the API sends. */
const AMENITY_ICONS = {
  Rooms: "meeting_room",
  Kitchen: "soup_kitchen",
  Bathroom: "shower",
  Bedroom: "king_bed",
  Laundry: "local_laundry_service",
  "Heating and cooling": "ac_unit",
  Entertainment: "tv",
  Internet: "wifi",
  Safety: "security",
  Parking: "local_parking",
  Outdoor: "deck",
};

export function PropertyAmenities({ property }) {
  const [all, setAll] = useState(false);
  const groups = amenityGroups(property);
  if (groups.length === 0) return null;
  const foldable = groups.some((group) => group.folded);
  return (
    <section className="pd-amenities" aria-labelledby="pd-amenities-title">
      <div className="pd-amenities-head">
        <Reveal as="h2" kind="rise" className="pd-section-title" id="pd-amenities-title">What you will find here</Reveal>
        {foldable ? (
          <button type="button" className="btn-outline" aria-expanded={all} aria-controls="pd-amenity-groups" onClick={() => setAll(!all)}>
            {all ? "Show fewer amenities" : "Show all amenities"}
          </button>
        ) : null}
      </div>
      <div className="pd-amenities-groups" id="pd-amenity-groups">
        {groups.map(({ category, items, folded }) => (
          <div className="pd-amenity-group" key={category} hidden={folded && !all}>
            <h3><Icon name={AMENITY_ICONS[category] ?? "check_circle"} />{category}</h3>
            <ul className="pd-amenity-list">{items.map((item) => <li key={item}>{item}</li>)}</ul>
          </div>
        ))}
      </div>
    </section>
  );
}
