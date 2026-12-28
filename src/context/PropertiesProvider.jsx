import { createContext, useContext, useMemo } from "react";
import { presentProperty } from "../lib/presentProperty";
import { isPropertyId, propertyListPath, propertyPath } from "../lib/propertiesApi";
import { usePropertyResource } from "../lib/usePropertyResource";

const EMPTY = [];
const PropertiesContext = createContext({ status: "loading", properties: EMPTY, stale: false, reload() {} });

/** Loads the property list once and shares it with the whole site. */
export function PropertiesProvider({ children }) {
  const { status, data, reload } = usePropertyResource(propertyListPath());
  const value = useMemo(
    () => ({ status, properties: data?.properties.map(presentProperty) ?? EMPTY, stale: Boolean(data?.stale), reload }),
    [status, data, reload],
  );
  return <PropertiesContext.Provider value={value}>{children}</PropertiesContext.Provider>;
}

/** Every active property. `status` is "loading", "ready" or "error". */
export function useProperties() {
  return useContext(PropertiesContext);
}

/**
 * One property by ID. `status` can also be "notFound".
 * The shared list fills the page at once while the full details load.
 */
export function useProperty(id) {
  const valid = isPropertyId(id);
  const { properties } = useProperties();
  const { status, data, error, reload } = usePropertyResource(valid ? propertyPath(id) : null);

  const property = useMemo(() => (data ? presentProperty(data.property) : null), [data]);

  if (!valid || error?.notFound) return { status: "notFound", property: null, stale: false, reload };
  if (data) return { status: "ready", property, stale: Boolean(data.stale), reload };
  const listed = properties.find((item) => String(item.id) === String(id));
  if (listed) return { status: "ready", property: listed, stale: false, reload };
  return { status, property: null, stale: false, reload };
}
