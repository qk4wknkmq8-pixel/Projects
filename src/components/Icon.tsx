import {
  Anchor, Armchair, Beer, CalendarCheck, Camera, Castle, Clover, Compass, Copy, Crown, Flag, Flame, Footprints, Globe, Luggage, Map, Medal, Moon, MoonStar, Mountain, Music, Plane, PlaneTakeoff, Ruler, Stamp, Star, Sunrise, Trophy, Wine,
  type LucideIcon, type LucideProps,
} from "lucide-react";

// Only the icons referenced by server/achievements.ts, so the bundle doesn't ship all of lucide.
const ICONS: Record<string, LucideIcon> = {
  Anchor, Armchair, Beer, CalendarCheck, Camera, Castle, Clover, Compass, Copy, Crown, Flag, Flame, Footprints, Globe, Luggage, Map, Medal, Moon, MoonStar, Mountain, Music, Plane, PlaneTakeoff, Ruler, Stamp, Star, Sunrise, Trophy, Wine,
};

/** Renders a lucide icon by name (names come from the achievements API). */
export function Icon({ name, ...props }: { name: string } & LucideProps) {
  const C = ICONS[name] ?? Beer;
  return <C {...props} />;
}
