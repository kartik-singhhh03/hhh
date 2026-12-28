import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";

export default [
  { ignores: ["dist/**", "node_modules/**", "discovery/**", "public/**"] },
  js.configs.recommended,
  {
    files: ["src/**/*.{js,jsx}"],
    languageOptions: { globals: globals.browser, parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { "react-hooks": reactHooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      "no-restricted-imports": ["error", {
        patterns: [
          { group: ["**/lib/lodgify/**", "**/lib/config/**"], message: "Server-side code must not reach the browser bundle. Only lib/shared may." },
          { group: ["**/featuredProperties*", "**/MarjanIslandAdvantage*", "**/sanitizeHtml*"], message: "Disconnected in Phase 2: property data comes from useProperties()." },
          { group: ["**/LodgifyBookingBox*"], message: "Disconnected in Phase 4: it books one fixed property. Use StayQuote." },
          { group: ["**/LodgifySearchBar*"], message: "Disconnected in Phase 5: it sends guests to another website." },
          { group: ["**/components/ContactForm*", "**/Reviews*"], message: "Disconnected in Phase 6: use EnquiryForm. The testimonials are not verified." },
        ],
      }],
    },
  },
  {
    files: ["api/**/*.js", "lib/**/*.mjs", "scripts/**/*.mjs", "tests/**/*.{mjs,jsx}", "*.{js,mjs}"],
    languageOptions: { globals: globals.node, parserOptions: { ecmaFeatures: { jsx: true } } },
  },
  {
    files: ["tests/**/*.jsx"],
    languageOptions: { globals: globals.browser },
  },
  {
    // Superseded modules, kept until their removal is approved. They mislabel
    // euro prices and return invented fallback prices, so nothing may use them.
    files: ["api/**/*.js", "lib/lodgify/{propertiesHandler,propertyService,normalizeProperty,quoteHandler,quoteService,normalizeQuote,bookingHandlers,availabilityService,normalizeAvailability}.mjs", "vite.lodgifyApi.mjs"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{ group: ["**/mergeProperties.mjs", "**/fetchProperties.mjs", "**/fallbackProperties.mjs", "**/legacyPropertyAdapter.mjs", "**/staticPropertyAssets.mjs"], message: "Superseded: use propertyService.mjs." }],
      }],
    },
  },
];
