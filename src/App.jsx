import { Suspense, lazy, useEffect } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import Sections from "./components/Sections";
import Footer from "./components/Footer";
import WhatsAppButton from "./components/WhatsAppButton";
import { isPublished, LEGAL_PAGES } from "./content/legalPages";
import { applySeo, SITE_ORIGIN } from "./lib/seo";

const About = lazy(() => import("./pages/About"));
const PropertyOwners = lazy(() => import("./pages/PropertyOwners"));
const Services = lazy(() => import("./pages/Services"));
const Commission = lazy(() => import("./pages/Commission"));
const HowItWorks = lazy(() => import("./pages/HowItWorks"));
const RoiCalculator = lazy(() => import("./pages/RoiCalculator"));
const Partnerships = lazy(() => import("./pages/Partnerships"));
const PartnershipAgreements = lazy(() => import("./pages/PartnershipAgreements"));
const RealEstateAgencies = lazy(() => import("./pages/RealEstateAgencies"));
const PropertyDetails = lazy(() => import("./pages/PropertyDetails"));
const Search = lazy(() => import("./pages/Search"));
const PropertySlugRedirect = lazy(() => import("./pages/PropertySlugRedirect"));
const GalleryPage = lazy(() => import("./pages/GalleryPage"));
const ContactPage = lazy(() => import("./pages/Contact"));
const GuestFaq = lazy(() => import("./pages/GuestFaq"));
const BookingTerms = lazy(() => import("./pages/BookingTerms"));
const SecurityDeposit = lazy(() => import("./pages/SecurityDeposit"));
const ExploreRak = lazy(() => import("./pages/ExploreRak"));
const SpecialOffers = lazy(() => import("./pages/SpecialOffers"));
const PostHandover = lazy(() => import("./pages/PostHandover"));
const LegalPage = lazy(() => import("./pages/LegalPage"));
const NotFound = lazy(() => import("./pages/NotFound"));

const SEO_BY_PATH = {
  "/": {
    title: "Holiday Home Host | Holiday Homes in Ras Al Khaimah",
    description:
      "Book a holiday home in Ras Al Khaimah with live availability and prices, or let Holiday Home Host manage your property.",
  },
  "/about": {
    title: "About Us | Holiday Home Host",
    description:
      "Holiday Home Host FZ-LLC manages holiday homes in Ras Al Khaimah for guests and property owners. Read how we work.",
  },
  "/property-owners": {
    title: "Holiday Home Management for Owners in Ras Al Khaimah | Holiday Home Host",
    description:
      "Management, setup and ongoing support for owners and investors with property in Ras Al Khaimah. Discuss your property with us.",
  },
  "/services": {
    title: "Property Management Services | Holiday Home Host",
    description:
      "Holiday home management, performance follow-up, owner reporting and rental conversion support in Ras Al Khaimah.",
  },
  "/commission": {
    title: "Management Fees and Costs | Holiday Home Host",
    description:
      "Which costs a holiday home can involve, and what to discuss before you agree on a management arrangement.",
  },
  "/how-it-works": {
    title: "How It Works for Owners | Holiday Home Host",
    description:
      "Six steps from your first enquiry to ongoing holiday home management, with answers to common questions from owners.",
  },
  "/roi-calculator": {
    title: "Rental Revenue Estimator | Holiday Home Host",
    description:
      "Estimate holiday rental revenue with your own figures, and see which costs to include. Not a forecast or a promise of income.",
  },
  "/partnerships": {
    title: "Partnerships | Holiday Home Host",
    description:
      "For agencies, travel businesses and service providers that would like to work with Holiday Home Host in Ras Al Khaimah.",
  },
  "/partnership-agreements": {
    title: "Partnership Agreements | Holiday Home Host",
    description:
      "How the terms of working with Holiday Home Host are agreed, individually and in writing.",
  },
  "/real-estate-agencies": {
    title: "For Real Estate Agencies | Holiday Home Host",
    description:
      "How Holiday Home Host can support your clients with handover, setup and holiday home management in Ras Al Khaimah.",
  },
  "/search": {
    title: "Find Your Holiday Home | Holiday Home Host",
    description:
      "Search all our holiday homes in Ras Al Khaimah by area, dates and guests, with live availability and prices in AED.",
  },
  "/gallery": {
    title: "Property Gallery | Holiday Home Host",
    description:
      "Browse our full photo gallery of our holiday homes in Ras Al Khaimah.",
  },
  "/guest-faq": {
    title: "Guest FAQ | Holiday Home Host",
    description:
      "Answers for guests about booking, check-in, payments, house rules and staying in our holiday homes in Ras Al Khaimah.",
  },
  "/booking-terms": {
    title: "Booking Terms and Cancellation | Holiday Home Host",
    description:
      "Where to find the booking, payment and cancellation terms of your stay with Holiday Home Host, and what to read before you book.",
  },
  "/security-deposit": {
    title: "Security Deposit | Holiday Home Host",
    description:
      "How guests of Holiday Home Host learn about any security or card-authorisation requirement for their reservation.",
  },
  "/explore-rak": {
    title: "Explore Ras Al Khaimah | Holiday Home Host",
    description:
      "A short guide to beaches, mountains, heritage places and shopping in Ras Al Khaimah for guests of Holiday Home Host.",
  },
  "/special-offers": {
    title: "Special Offers and Monthly Stays | Holiday Home Host",
    description:
      "Planning a longer stay in Ras Al Khaimah? Select your dates to see the latest rates and applicable offers for each holiday home.",
  },
  "/post-handover-services": {
    title: "Post-Handover Property Services | Holiday Home Host",
    description:
      "Inspection, registration coordination, furnishing and care after you receive a property in Ras Al Khaimah, also for overseas investors.",
  },
  "/contact": {
    title: "Contact Us | Holiday Home Host",
    description:
      "Contact Holiday Home Host about a stay, your property or working together in Ras Al Khaimah.",
  },
};

function getNavOffset() {
  const nav = document.getElementById("mainNav");
  return nav ? nav.getBoundingClientRect().height + 14 : 92;
}

/** The address stays as it is, so it does not count as a visit to another section. */
function skipToContent(event) {
  event.preventDefault();
  document.getElementById("content")?.focus();
}

export default function App() {
  const location = useLocation();

  useEffect(() => {
    // Property pages set their own details, once their data has loaded.
    if (location.pathname.startsWith("/property/")) return;

    const legal = LEGAL_PAGES.find((page) => page.path === location.pathname && isPublished(page));
    const known = (legal && { title: `${legal.title} | Holiday Home Host`, description: legal.description })
      ?? SEO_BY_PATH[location.pathname] ?? (location.pathname.startsWith("/properties/") ? SEO_BY_PATH["/"] : null);
    const seo = known ?? { title: "Page Not Found | Holiday Home Host", description: "This page could not be found." };
    applySeo({
      title: seo.title,
      description: seo.description,
      // An unknown address must not present itself as a page of its own.
      canonical: `${SITE_ORIGIN}${known ? location.pathname : "/"}`,
      image: `${SITE_ORIGIN}/image-3.webp`,
      index: Boolean(known),
    });
  }, [location.pathname]);

  useEffect(() => {
    if (!location.hash) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      return;
    }

    const id = location.hash.replace("#", "");
    window.setTimeout(() => {
      const target = document.getElementById(id);
      if (!target) return;

      const top =
        target.getBoundingClientRect().top + window.scrollY - getNavOffset();
      window.scrollTo({ top }); // smooth only when the visitor allows motion, see styles.css
    }, 80);
  }, [location]);

  return (
    <div className="hhh-fw">
      <a className="skip-link" href="#content" onClick={skipToContent}>Skip to content</a>
      <Navbar />
      <span id="content" tabIndex={-1} />

      <Suspense fallback={<div className="page-loading" />}>
        <Routes>
          <Route
            path="/"
            element={
              <main>
                <Hero />
                <Sections />
              </main>
            }
          />
          <Route path="/about" element={<About />} />
          <Route path="/property-owners" element={<PropertyOwners />} />
          <Route path="/services" element={<Services />} />
          <Route path="/commission" element={<Commission />} />
          <Route path="/how-it-works" element={<HowItWorks />} />
          <Route path="/roi-calculator" element={<RoiCalculator />} />
          <Route path="/partnerships" element={<Partnerships />} />
          <Route path="/partnership-agreements" element={<PartnershipAgreements />} />
          <Route path="/real-estate-agencies" element={<RealEstateAgencies />} />
          <Route path="/property/:id" element={<PropertyDetails />} />
          <Route path="/properties/:slug" element={<PropertySlugRedirect />} />
          <Route path="/search" element={<Search />} />
          <Route path="/gallery" element={<GalleryPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/guest-faq" element={<GuestFaq />} />
          <Route path="/booking-terms" element={<BookingTerms />} />
          <Route path="/security-deposit" element={<SecurityDeposit />} />
          <Route path="/explore-rak" element={<ExploreRak />} />
          <Route path="/special-offers" element={<SpecialOffers />} />
          <Route path="/post-handover-services" element={<PostHandover />} />
          {LEGAL_PAGES.map((page) => <Route key={page.path} path={page.path} element={<LegalPage page={page} />} />)}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>

      <Footer />
      <WhatsAppButton />
    </div>
  );
}
