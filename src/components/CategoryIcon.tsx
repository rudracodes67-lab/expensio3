import React from 'react';
import {
  BookOpen,
  Bus,
  Car,
  Coffee,
  Dumbbell,
  Film,
  Fuel,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Phone,
  Plane,
  Repeat,
  Shirt,
  ShoppingBag,
  ShoppingBasket,
  Tag,
  Utensils,
  Wifi,
  Wrench,
  Zap,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string; size?: number }>> = {
  Utensils,
  ShoppingBasket,
  Fuel,
  Bus,
  ShoppingBag,
  Home,
  Zap,
  HeartPulse,
  GraduationCap,
  Film,
  Plane,
  Shirt,
  Repeat,
  Coffee,
  Phone,
  Wifi,
  Wrench,
  Gift,
  Dumbbell,
  BookOpen,
  Car,
  Tag,
};

interface CategoryIconProps {
  name: string;
  size?: number;
  className?: string;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({
  name,
  size = 18,
  className = '',
}) => {
  const Icon = ICON_MAP[name] ?? Tag;
  return <Icon size={size} className={className} />;
};
