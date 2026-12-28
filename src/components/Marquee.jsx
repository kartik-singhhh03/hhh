import Loop from "./Loop";
import Wave from "./Wave";

const PHRASES = ["Holiday homes", "Coastal living", "Ras Al Khaimah", "Thoughtful property management", "Exceptional stays"];

export default function Marquee() {
  return (
    <Loop className="marquee" seconds={92}>
      {[...PHRASES, ...PHRASES].map((phrase, i) => <span className={`marquee-item${phrase.length > 20 ? " marquee-item--long" : ""}`} key={i}>{phrase}<Wave /></span>)}
    </Loop>
  );
}
