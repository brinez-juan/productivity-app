export const HABIT_ICON_NAMES = [
  'droplet', 'footprints', 'book', 'dumbbell', 'brain', 'salad', 'pen', 'code', 'music', 'sun',
  'moon', 'heart', 'sparkles', 'pill', 'coffee', 'smartphone', 'cigarette', 'wine', 'candy', 'gamepad',
] as const;

export type HabitIconName = (typeof HABIT_ICON_NAMES)[number];

/** Equivalencias para hábitos creados con la versión anterior (que usaba emojis). */
export const LEGACY_EMOJI_ICONS: Record<string, string> = {
  '💧': 'droplet',
  '🏃': 'footprints',
  '📖': 'book',
  '🧘': 'brain',
  '💪': 'dumbbell',
  '🥗': 'salad',
  '🦷': 'sparkles',
  '📵': 'smartphone',
  '🚬': 'cigarette',
  '🍺': 'wine',
  '🍬': 'candy',
  '☕': 'coffee',
  '🎮': 'gamepad',
  '✍️': 'pen',
  '🛏️': 'moon',
  '💊': 'pill',
};

/** Nombre de ícono válido para lo guardado; 'circle' si no se reconoce. */
export function habitIconName(stored: string): HabitIconName | 'circle' {
  if ((HABIT_ICON_NAMES as readonly string[]).includes(stored)) return stored as HabitIconName;
  return (LEGACY_EMOJI_ICONS[stored] as HabitIconName | undefined) ?? 'circle';
}


