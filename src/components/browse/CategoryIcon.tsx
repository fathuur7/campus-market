import {
  Bike,
  BookOpen,
  Briefcase,
  Camera,
  Car,
  Gift,
  Lamp,
  Laptop,
  LayoutGrid,
  Music,
  Shirt,
} from "lucide-react";
import type { CategoryIconKey } from "@/constants/categories";

export type CategoryIconName = CategoryIconKey | "all";

export interface CategoryIconProps {
  icon: CategoryIconName;
  size?: number;
}

export function CategoryIcon({ icon, size = 16 }: CategoryIconProps) {
  const props = { size, strokeWidth: 1.75, "aria-hidden": true as const };

  switch (icon) {
    case "all":
      return <LayoutGrid {...props} />;
    case "laptop":
      return <Laptop {...props} />;
    case "car":
      return <Car {...props} />;
    case "bike":
      return <Bike {...props} />;
    case "lamp":
      return <Lamp {...props} />;
    case "shirt":
      return <Shirt {...props} />;
    case "music":
      return <Music {...props} />;
    case "briefcase":
      return <Briefcase {...props} />;
    case "camera":
      return <Camera {...props} />;
    case "book":
      return <BookOpen {...props} />;
    case "gift":
      return <Gift {...props} />;
  }
}
