import {
  Building2,
  Church,
  Factory,
  Flag,
  Landmark,
  MapPin,
  Mountain,
  Plane,
  RadioTower,
  ShoppingBasket,
  TreePine,
  Waves,
  type LucideProps,
} from "lucide-react";

// Each sub city is drawn by the place people know it for.
const ICONS: Record<string, typeof MapPin> = {
  Bole: Plane, // Bole International Airport
  Arada: Landmark, // Piassa, the old city centre
  Kirkos: Flag, // Meskel Square
  Lideta: Church, // named for Lideta Mariam
  "Addis Ketema": ShoppingBasket, // Merkato
  Yeka: Mountain, // the Yeka hills toward Entoto
  Gulele: TreePine, // the Entoto forest and the botanic garden
  "Kolfe Keranio": Waves, // the western edge toward the Gefersa reservoir
  "Nifas Silk-Lafto": RadioTower, // named for the old wireless mast
  "Akaky Kaliti": Factory, // the Akaki industrial zone
  "Lemi Kura": Building2, // the Ayat and CMC condominiums
};

/** The sub city's own icon, or a plain pin for a name not on the list. */
export function SubCityIcon({ name, ...props }: { name: string } & LucideProps) {
  const Icon = ICONS[name] ?? MapPin;
  return <Icon aria-hidden {...props} />;
}
