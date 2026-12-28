import { Navigate, useParams } from "react-router-dom";
import { slugToLodgifyId } from "../data/propertyRoutes";
import { isPropertyId } from "../lib/propertiesApi";

export default function PropertySlugRedirect() {
  const { slug } = useParams();
  const lodgifyId = Object.hasOwn(slugToLodgifyId, slug) ? slugToLodgifyId[slug] : isPropertyId(slug) ? slug : null;

  if (!lodgifyId) {
    return <Navigate to="/" replace />;
  }

  return <Navigate to={`/property/${lodgifyId}`} replace />;
}
