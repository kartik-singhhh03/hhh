import { publicText } from "../content/approvalGate";
import { AREAS, PROPERTY_CONTENT } from "../content/propertyContent";
import { arrangePhotos } from "../config/photoPreferences";
import { formatTime } from "./propertyDisplay";

/**
 * Turns one property from the API into what the site may show. It runs once, where
 * the data arrives, so no page can show an unapproved sentence by accident.
 * Facts, prices and IDs are passed on unchanged.
 */
export function presentProperty(raw) {
  const content = PROPERTY_CONTENT[raw.id] ?? null;
  const description = publicDescription(raw.description);
  const property = { ...arrangePhotos(raw), description };
  const { intro, rooms } = readDescription(description);
  return {
    ...property,
    title: content?.lodgifyName === raw.name ? content.title : undefined,
    intro: content?.intro ?? intro,
    about: content?.about ?? null,
    rooms: (content?.rooms ?? rooms).map((room) => ({ ...room, photoIndex: findPhoto(property, room) })),
    areaText: AREAS[raw.city?.split(",")[0].trim()] ?? null,
    areaPhotoIndex: content?.areaPhoto ? findPhoto(property, { photo: content.areaPhoto }) : -1,
    houseRuleGroups: groupHouseRules(raw),
  };
}

const ROOMS = [
  ["living", /^living/i, /living/i],
  ["bedroom", /^(?:bed ?room|sleeping)/i, /bed ?room/i],
  ["kitchen", /^kitchen/i, /kitchen/i],
  ["bathroom", /^bath ?room/i, /bath ?room|toilet/i],
  ["balcony", /^balcon/i, /balcon/i],
];

/** This home's own photo of a room: the chosen one, or the first with a fitting caption. */
function findPhoto({ photos }, { key, photo }) {
  if (photo) return photos.findIndex(({ url }) => url.includes(photo));
  const caption = photo === undefined && ROOMS.find(([name]) => name === key)?.[2];
  return caption ? photos.findIndex((item) => caption.test(item.caption ?? "")) : -1;
}

function publicDescription(text) {
  if (!text) return null;
  const kept = text.split("\n\n").map((paragraph) => publicText(paragraph)).filter(Boolean);
  return kept.join("\n\n") || null;
}

/** For a home without edited text: the first paragraph, and the rooms by their headings. */
function readDescription(text) {
  const rooms = [];
  let current = null;
  let intro = null;
  for (const line of text?.split("\n\n") ?? []) {
    const room = line.length <= 40 && ROOMS.find(([, heading]) => heading.test(line));
    if (room) rooms.push((current = { key: room[0], title: line.replace(/:$/, ""), text: "" }));
    else if (current && line.startsWith("- ")) current.text = `${current.text} ${line.slice(2)}`.trim();
    else {
      current = null;
      intro ??= line;
    }
  }
  return { intro, rooms: rooms.filter((room) => room.text) };
}

const RULE_GROUPS = [
  { id: "check-in", title: "Check-in and check-out", heading: /check-?in/i },
  { id: "arrival", title: "Registration and arrival", heading: /registration|access/i },
  { id: "smoking", title: "Smoking", heading: /smok/i },
  { id: "pets", title: "Pets", heading: /\bpets?\b/i },
  { id: "damage", title: "Lost or damaged items", heading: /lost|damage/i },
  { id: "services", title: "Supplies and additional services", heading: /amenit|service|suppl/i },
  { id: "cleaning", title: "Cleaning", heading: /clean/i },
  { id: "general", title: "Good to know", heading: /note|general/i },
];

/* Directions to the right place. They state no condition and no amount. */
const guidance = (property) => {
  const from = formatTime(property.checkInTime);
  const until = formatTime(property.checkOutTime);
  return {
    "check-in": [
      from && `You can check in from ${from}.`, until && `Please check out by ${until}.`,
      "If you would like to arrive earlier or leave later, contact our team for confirmation before arrival.",
    ],
    arrival: ["Your booking confirmation will contain the relevant contact and arrival instructions."],
    services: ["If you need a baby cot, a high chair or an extra bed, please ask our team before you book."],
  };
};

const CLOCK_TIME = /\b\d{1,2}:\d{2}\s*[ap]m\b/i; // the exact times come from their own Lodgify fields
const COURTESY = /^(?:we appreciate your cooperation|these rules are in place)/i;

function groupHouseRules(property) {
  const lines = new Map(RULE_GROUPS.map(({ id }) => [id, []]));
  let group = "general";
  for (const line of property.houseRules ?? []) {
    const heading = !/^[-–]/.test(line) && line.length <= 40 && !/[.!?]$/.test(line);
    if (heading) {
      group = RULE_GROUPS.find((item) => item.heading.test(line))?.id ?? "general";
      continue;
    }
    const kept = publicText(line.replace(/^[-–]\s*/, "")).split(/(?<=[.!?])\s+/)
      .filter((text) => text && !CLOCK_TIME.test(text) && !COURTESY.test(text)).join(" ");
    if (kept) lines.get(group).push(kept);
  }
  const fixed = guidance(property);
  return RULE_GROUPS
    .map(({ id, title }) => ({ id, title, lines: id === "check-in" || id === "arrival" ? [...(fixed[id] ?? []), ...lines.get(id)] : [...lines.get(id), ...(fixed[id] ?? [])] }))
    .map((item) => ({ ...item, lines: item.lines.filter(Boolean) }))
    .filter((item) => item.lines.length > 0);
}
