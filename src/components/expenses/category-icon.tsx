"use client";

import {
  Clapperboard,
  Plane,
  Receipt,
  ShoppingBasket,
  Tag,
  Utensils,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface CategoryIconProps {
  category?: string | null;
  className?: string;
}

export function CategoryIcon({ category, className }: CategoryIconProps) {
  const iconClass = cn("size-3.5 shrink-0", className);
  switch (category?.trim().toLowerCase()) {
    case "groceries":
      return <ShoppingBasket className={iconClass} aria-hidden="true" />;
    case "bills":
      return <Receipt className={iconClass} aria-hidden="true" />;
    case "travel":
      return <Plane className={iconClass} aria-hidden="true" />;
    case "food":
      return <Utensils className={iconClass} aria-hidden="true" />;
    case "entertainment":
      return <Clapperboard className={iconClass} aria-hidden="true" />;
    default:
      return <Tag className={iconClass} aria-hidden="true" />;
  }
}
