import Marquee from "./Marquee";
import Property from "./Property";
import { HowToBook } from "./GuestPage";
import Experience from "./Experience";
import OwnerCta from "./OwnerCta";
import Gallery from "./Gallery";
import Explore from "./Explore";
import Contact from "./Contact";

/** Marquee, who we are, homes, impressions, booking, the place, owners, one last choice. */
export default function Sections() {
  return (
    <>
      <Marquee />
      <Experience />
      <Property />
      <Gallery />
      <HowToBook photo />
      <Explore />
      <OwnerCta />
      <Contact />
    </>
  );
}
