"use client";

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
