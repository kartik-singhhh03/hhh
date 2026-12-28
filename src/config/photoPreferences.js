/**
 * Which Lodgify photo to show first, and which not to show, by Lodgify's own
 * photo ID. All photos and their order still come from Lodgify. An ID that no
 * longer exists there simply has no effect.
 */
const FIRST = [
  "f80639aa-c31d-437f-be82-5ab42cf1742d", // studio: the bedroom, instead of the car park
  // 1 bedroom: pool, living room, bedroom and open kitchen, before the reception and details
  "3348a675-3822-445e-bf8d-852f7dabbba9", "0687e979-1c6d-4c44-8c12-735815dbb7fc", "2280bb61-9c77-4969-aa2d-35c0baa03645", "e93287f8-53b2-4a1f-be2a-10f8e1fc78d3",
];

const LAST = [
  "01c5ab6c-06f7-43af-8fb7-b5030ebaefdc", // studio: shared terrace in the evening
  "b96d3032-99a3-4004-81ec-c69385940682", // studio: view of the car park
];

/* These show the building's name on its sign. Only the general area may be public. */
const HIDDEN = [
  "cd39c1c3-2fa0-4a10-9f7c-96453b8d5662", "10206a6a-8d2b-414c-b71d-a1266cebadf9",
  "bacb3ed1-a55d-4258-8ba1-25286150bbde", // view from the balcony. /balcony-view.webp is the same view without the sign.
];

const matches = (ids) => (photo) => ids.some((id) => photo.url.includes(id));
const isFirst = matches(FIRST);
const isLast = matches(LAST);
const isHidden = matches(HIDDEN);

export function arrangePhotos(property) {
  const shown = property.photos.filter((photo) => !isHidden(photo));
  return {
    ...property,
    photos: [...shown.filter(isFirst), ...shown.filter((photo) => !isFirst(photo) && !isLast(photo)), ...shown.filter(isLast)],
  };
}
