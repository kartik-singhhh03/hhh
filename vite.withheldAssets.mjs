import { rm } from "node:fs/promises";
import { join } from "node:path";

/**
 * Pictures that stay in public/ but must not reach the live website. Every file in
 * public/ can be opened by its address, also when no page uses it. The build
 * removes these from its own output only. The originals are never touched.
 */
export const WITHHELD_ASSETS = [
  "image-1.webp", "image-2.webp", "image-5.webp", // the building's name is readable on a sign
  "dara-img.webp", // photo of the founder: approval pending
  "hero.webp", "hero-800.webp", // an unidentified resort, not one of our homes
  // photos whose licence asks for a credit on the page: not wanted
  "rak-al-hamra-1280.webp",
  "rak-al-hamra-640.webp",
  "rak-al-jazeera-al-hamra-1200.webp",
  "rak-al-jazeera-al-hamra-640.webp",
  "rak-dhayah-fort-1280.webp",
  "rak-dhayah-fort-720.webp",
  "rak-jebel-jais-1500.webp",
  "rak-jebel-jais-720.webp",
  "rak-mangroves-1280.webp",
  "rak-mangroves-640.webp",
  "rak-marjan-sea-1920.webp",
  "rak-marjan-sea-960.webp",
  "rak-national-museum-1280.webp",
  "rak-national-museum-640.webp",
];

export function withheldAssets() {
  let output;
  return {
    name: "hhh-withheld-assets",
    apply: "build",
    configResolved(config) {
      output = config.build.outDir.startsWith("/") || /^[a-z]:/i.test(config.build.outDir) ? config.build.outDir : join(config.root, config.build.outDir);
    },
    async closeBundle() {
      await Promise.all(WITHHELD_ASSETS.map((name) => rm(join(output, name), { force: true })));
    },
  };
}
