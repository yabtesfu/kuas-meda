"use client";

// A client boundary around KmMap so the field page (a Server Component) can
// show the map without importing Leaflet on the server - `ssr: false` is only
// legal inside a client component, and Leaflet reaches for `window` the moment
// it is imported.

import dynamic from "next/dynamic";
import type { MapField } from "./km-map";

const KmMap = dynamic(() => import("./km-map").then((m) => m.KmMap), {
  ssr: false,
  loading: () => <div className="absolute inset-0 bg-[hsl(var(--kmf-inner))]" />,
});

export function FieldLocationMap({
  field,
  ariaLabel,
}: {
  field: MapField;
  ariaLabel: string;
}) {
  return <KmMap fields={[field]} single ariaLabel={ariaLabel} />;
}
