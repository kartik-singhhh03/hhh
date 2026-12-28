import { Link } from "react-router-dom";
import ExploreSection from "./ExploreSection";

const HAYAT_CARDS = [
  {
    title: "Hayat Island Beach",
    desc: "Sand and calm water on Hayat Island.",
    image: "/beach_hayat.jpeg",
    alt: "Sandy beach and calm blue sea",
  },
  {
    title: "Poolside Leisure",
    desc: "A pool close to the apartments, for a quiet hour between trips.",
    image: "/image-7.webp",
    alt: "Pool beside the apartments",
  },
  {
    title: "Time on the Balcony",
    desc: "Some of our homes have a balcony with a view of the water.",
    image: "/balcony-view.webp",
    alt: "Balcony with sea view",
  },
  {
    title: "Bright Living Spaces",
    desc: "Light living areas with space to sit, eat and relax.",
    image: "/image-12.webp",
    alt: "Apartment living room and dining area",
  },
];

export default function Explore() {
  return (
    <ExploreSection
      id="explore"
      image="/pacific-apt-15.webp"
      title="The coast around our homes"
      subtitle="A few impressions of the islands our homes are on. Each home has its own page with its exact facilities."
      cards={HAYAT_CARDS}
      action={<Link to="/explore-rak" className="btn-outline btn-outline--light">Explore Ras Al Khaimah</Link>}
    />
  );
}
