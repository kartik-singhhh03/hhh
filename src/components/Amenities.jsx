import Icon from "./Icon";
export default function Amenities() {
  return (
    <section className="amenities-section" id="amenities">
      <div className="container">
        <div
          className="reveal"
          style={{ textAlign: "center", marginBottom: 0 }}
          id="services"
        >
          <div className="section-label" style={{ justifyContent: "center" }}>
            Our Services
          </div>
          <h2 className="section-title" style={{ textAlign: "center" }}>
            What We Do for Property Owners
          </h2>
          <p
            className="section-desc"
            style={{ textAlign: "center", margin: "0 auto" }}
          >
            Support for owners, from setup to daily management. We agree the scope with you.
          </p>
        </div>
        <div className="amenities-grid">
          <div className="amenity-card reveal reveal-delay-1">
            <div className="amenity-icon-wrap">
              <Icon name="support_agent" />
            </div>
            <h3>Guest Communication</h3>
          </div>
          <div className="amenity-card reveal reveal-delay-2">
            <div className="amenity-icon-wrap">
              <Icon name="trending_up" />
            </div>
            <h3>Pricing and Positioning</h3>
          </div>
          <div className="amenity-card reveal reveal-delay-3">
            <div className="amenity-icon-wrap">
              <Icon name="photo_camera" />
            </div>
            <h3>Photography and Inventory</h3>
          </div>
          <div className="amenity-card reveal reveal-delay-4">
            <div className="amenity-icon-wrap">
              <Icon name="cleaning_services" />
            </div>
            <h3>Housekeeping &amp; Maintenance</h3>
          </div>
          <div className="amenity-card reveal reveal-delay-1">
            <div className="amenity-icon-wrap">
              <Icon name="library_books" />
            </div>
            <h3>Owner Reporting</h3>
          </div>
          <div className="amenity-card reveal reveal-delay-2">
            <div className="amenity-icon-wrap">
              <Icon name="travel_explore" />
            </div>
            <h3>Booking Coordination</h3>
          </div>
          <div className="amenity-card reveal reveal-delay-3">
            <div className="amenity-icon-wrap">
              <Icon name="gavel" />
            </div>
            <h3>Licensing Coordination</h3>
          </div>
          <div className="amenity-card reveal reveal-delay-4">
            <div className="amenity-icon-wrap">
              <Icon name="badge" />
            </div>
            <h3>Property Inspections</h3>
          </div>
        </div>
      </div>
    </section>
  );
}
