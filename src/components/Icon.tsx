import {
  BookOpen,
  Brain,
  Candy,
  Circle,
  Cigarette,
  Code,
  Coffee,
  Droplet,
  Dumbbell,
  Footprints,
  Gamepad2,
  Heart,
  Moon,
  Music,
  PenLine,
  Pill,
  Salad,
  Smartphone,
  Sparkles,
  Sun,
  Wine,
  type LucideIcon,
} from 'lucide-react';
import { habitIconName, type HabitIconName } from '../lib/habitIcons';

// Íconos de línea para hábitos. Se guarda el nombre (texto), no el componente.
// El orden de este objeto es el del selector.
const HABIT_ICONS: Record<HabitIconName, LucideIcon> = {
  droplet: Droplet,
  footprints: Footprints,
  book: BookOpen,
  dumbbell: Dumbbell,
  brain: Brain,
  salad: Salad,
  pen: PenLine,
  code: Code,
  music: Music,
  sun: Sun,
  moon: Moon,
  heart: Heart,
  sparkles: Sparkles,
  pill: Pill,
  coffee: Coffee,
  smartphone: Smartphone,
  cigarette: Cigarette,
  wine: Wine,
  candy: Candy,
  gamepad: Gamepad2,
};

export function HabitIcon({ name, size = 22 }: { name: string; size?: number }) {
  const key = habitIconName(name);
  const Cmp = key === 'circle' ? Circle : HABIT_ICONS[key];
  return <Cmp size={size} strokeWidth={1.75} aria-hidden="true" />;
}
