/** Three layers per theme, from far to near. They are drawings, not pictures of a certain place. */
const LAYERS = {
  beaches: ["M0 170c60-26 120-26 200 0s140 26 200 0v130H0z", "M0 206c70 24 130 24 200 0s130-24 200 0v94H0z", "M0 246c60-20 130-20 200 0s140 20 200 0v54H0z"],
  nature: ["M0 210 70 140l50 40 80-100 70 84 50-44 80 82v88H0z", "M0 244l80-66 60 44 80-82 90 90 40-30 50 40v60H0z", "M0 276l110-52 90 40 90-56 110 60v32H0z"],
  culture: ["M40 300V150h20v-14h20v14h20v-14h20v14h20v-14h20v14h20v150z", "M200 300V190h24v-12h22v12h22v-12h22v12h22v-12h22v12h26v110z", "M0 300v-46h60a24 24 0 0 1 48 0h60a24 24 0 0 1 48 0h60a24 24 0 0 1 48 0h76v46z"],
  family: ["M20 300V170h60v130zm80 0V130h54v170zm180 0V150h60v150z", "M60 300V210h70v90zm100 0V176h80v124zm110 0V200h90v100z", "M0 262c60-16 130-16 200 0s140 16 200 0v38H0z"],
};

/** Layered silhouettes with a sun. They move a little when the card is pointed at. Decoration only. */
export default function Scene({ kind }) {
  return (
    <svg className="scene" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <circle className="scene-sun" cx="300" cy="92" r="38" />
      {LAYERS[kind].map((d, i) => <path key={d} className={`scene-layer scene-layer--${i + 1}`} d={d} />)}
    </svg>
  );
}
