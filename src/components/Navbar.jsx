import { useState, useEffect, useRef } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useProperties } from "../context/PropertiesProvider";
import { formatStartingPrice, getPropertyRoutePath, PRICE_UNAVAILABLE, publicTitle } from "../lib/propertyDisplay";
import Photo from "./Photo";

/** Below the homes in the "Our Properties" menu. */
const guestItems = [
  { to: "/#how-to-book", label: "How to Book" },
  { to: "/guest-faq", label: "Guest FAQ" },
  { to: "/booking-terms", label: "Booking Terms" },
  { to: "/security-deposit", label: "Security Deposit" },
  { to: "/special-offers", label: "Special Offers" },
];

const ownerItems = [
  { to: "/property-owners", label: "For Property Owners" },
  { to: "/commission", label: "Commission" },
  { to: "/services", label: "Services" },
  { to: "/how-it-works", label: "How It Works" },
  { to: "/roi-calculator", label: "ROI Calculator" },
  { to: "/post-handover-services", label: "Post-Handover Services" },
];

/** Pages that open with a dark photo. There the header lies on the photo until the visitor scrolls. */
const PHOTO_PAGES = new Set([
  "/", "/about", "/property-owners", "/services", "/post-handover-services", "/how-it-works", "/commission", "/roi-calculator",
  "/partnerships", "/partnership-agreements", "/real-estate-agencies",
]);

/** A menu of plain links, opened by a button. */
function LinkMenu({ id, label, items, open, pathname, onToggle, onChoose }) {
  const active = items.some((item) => item.to === pathname);
  return (
    <li className="nav-dropdown-wrap">
      <button
        type="button" className={`nav-dropdown-trigger ${active ? "active" : ""} ${open ? "open" : ""}`}
        onClick={onToggle} aria-expanded={open} aria-controls={id}
      >
        {label}
        <DropdownArrow />
      </button>
      <ul id={id} className={`nav-dropdown-menu nav-guest-menu ${open ? "open" : ""}`}>
        {items.map((item) => (
          <li key={item.to}>
            <Link to={item.to} onClick={onChoose} aria-current={item.to === pathname ? "page" : undefined}>{item.label}</Link>
          </li>
        ))}
      </ul>
    </li>
  );
}

function DropdownArrow() {
  return (
    <svg className="nav-dropdown-arrow" width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Navbar() {
  const location = useLocation();
  const { status, properties } = useProperties();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState(null); // "owners" | "properties" | null
  const onPhoto = PHOTO_PAGES.has(location.pathname) && !scrolled && !menuOpen;
  const dropdownOpen = openDropdown === "properties";
  const linksRef = useRef(null);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setOpenDropdown(null);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key !== "Escape") return;
      // Return the keyboard to the button that opened what is now closing.
      const nav = document.getElementById("mainNav");
      const inside = nav?.contains(document.activeElement);
      const opener = nav?.querySelector(".nav-dropdown-trigger.open") ?? nav?.querySelector(".nav-hamburger[aria-expanded='true']");
      if (opener?.matches(".nav-dropdown-trigger")) setOpenDropdown(null);
      else setMenuOpen(false);
      if (inside) opener?.focus();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

  // The page behind an open phone menu stays where it is.
  useEffect(() => {
    document.documentElement.classList.toggle("menu-locked", menuOpen);
    return () => document.documentElement.classList.remove("menu-locked");
  }, [menuOpen]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest?.(".nav-dropdown-wrap") || !linksRef.current?.contains(event.target)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const closeMenu = () => {
    setMenuOpen(false);
    setOpenDropdown(null);
  };

  const toggleDropdown = (name) => setOpenDropdown((current) => (current === name ? null : name));

  const linkClassName = ({ isActive }) => (isActive ? "active" : undefined);

  const handleLogoClick = (event) => {
    closeMenu();
    if (location.pathname === "/") {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // Check if any property page is active
  const isPropertiesActive =
    location.pathname.startsWith("/property/") ||
    location.pathname.startsWith("/properties/");

  return (
    <nav
      className={`nav ${scrolled ? "scrolled" : ""} ${menuOpen ? "menu-open" : ""} ${onPhoto ? "nav--photo" : ""}`}
      id="mainNav"
      aria-label="Main"
      onBlur={(event) => {
        // Tabbing out of an open menu closes it.
        if (event.relatedTarget && !event.target.closest(".nav-dropdown-wrap")?.contains(event.relatedTarget)) setOpenDropdown(null);
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setMenuOpen(false);
      }}
    >
      <Link
        to="/"
        className="nav-logo"
        onClick={handleLogoClick}
        aria-label="Holiday Home Host home"
      >
        <img
          src={onPhoto ? "/hhh-mark-light.webp" : "/hhh-mark.webp"}
          alt="Holiday Home Host"
          className="brand-logo-img"
          width={420}
          height={310}
        />
      </Link>

      <ul className="nav-links" id="navLinks" ref={linksRef}>
        <li><NavLink to="/" end className={linkClassName} onClick={closeMenu}>Home</NavLink></li>

        {/* All Properties Dropdown */}
        <li className="nav-dropdown-wrap">
          <button
            className={`nav-dropdown-trigger ${isPropertiesActive ? "active" : ""} ${dropdownOpen ? "open" : ""}`}
            onClick={() => toggleDropdown("properties")}
            type="button"
            aria-expanded={dropdownOpen}
            aria-controls="propertiesMenu"
            id="propertiesDropdownBtn"
          >
            Our Properties
            <DropdownArrow />
          </button>

          <div
            id="propertiesMenu"
            className={`nav-dropdown-menu nav-dropdown-menu--homes ${dropdownOpen ? "open" : ""}`}
          >
            {status === "loading" ? (
              <div className="nav-dropdown-message" role="status">Loading properties…</div>
            ) : null}
            {status === "error" ? (
              <div className="nav-dropdown-message" role="status">Properties are temporarily unavailable.</div>
            ) : null}
            {status === "ready" && properties.length === 0 ? (
              <div className="nav-dropdown-message" role="status">No properties to show right now.</div>
            ) : null}
            {properties.map((prop) => {
              const price = formatStartingPrice(prop.startingPrice);
              return (
                <Link
                  key={prop.id}
                  to={getPropertyRoutePath(prop)}
                  className="nav-dropdown-item"
                  onClick={closeMenu}
                >
                  <div className="nav-dropdown-item-img">
                    {prop.photos[0] ? <Photo property={prop} index={0} sizes="76px" alt="" /> : null}
                  </div>
                  <div className="nav-dropdown-item-info">
                    <span className="nav-dropdown-item-name">{publicTitle(prop)}</span>
                    {prop.generalLocation ? (
                      <span className="nav-dropdown-item-loc">
                        {prop.generalLocation}
                      </span>
                    ) : null}
                    <span className="nav-dropdown-item-price">
                      {price ? <>{price} <em>/ night</em></> : <em>{PRICE_UNAVAILABLE}</em>}
                    </span>
                  </div>
                </Link>
              );
            })}
            <ul className="nav-guest-links" aria-label="For guests">
              {guestItems.map((item) => (
                <li key={item.to}>
                  <Link to={item.to} onClick={closeMenu} aria-current={item.to === location.pathname ? "page" : undefined}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        </li>

        <LinkMenu
          id="ownersMenu" label="For Owners" items={ownerItems} open={openDropdown === "owners"} pathname={location.pathname}
          onToggle={() => toggleDropdown("owners")} onChoose={closeMenu}
        />
        <li><NavLink to="/about" className={linkClassName} onClick={closeMenu}>About Us</NavLink></li>
        <li><NavLink to="/explore-rak" className={linkClassName} onClick={closeMenu}>Explore RAK</NavLink></li>
        <li><NavLink to="/contact" className={linkClassName} onClick={closeMenu}>Contact</NavLink></li>
        <li><Link to="/search" className="nav-cta" onClick={closeMenu}>Book Your Stay</Link></li>
      </ul>

      <button
        className="nav-hamburger"
        id="navHamburger"
        type="button"
        aria-label="Toggle menu"
        aria-controls="navLinks"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen(!menuOpen)}
      >
        <span></span>
        <span></span>
        <span></span>
      </button>
    </nav>
  );
}
