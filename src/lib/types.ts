export interface User {
  id: number;
  username: string;
  email: string;
  displayName: string;
  homeTown: string | null;
  createdAt: string;
}

export interface Pub {
  id: number;
  slug: string;
  name: string;
  street: string;
  locality: string;
  region: string;
  postcode: string;
  country: string;
  lat: number;
  lng: number;
  phone: string | null;
  url: string | null;
  tags: string[];
  community: boolean;
  visits: number;
  lastVisit: string | null;
  wishlisted: boolean;
}

export interface Drink {
  id?: number;
  name: string;
  category: string;
  size: string;
  quantity: number;
  pricePence?: number | null;
}

export interface Visit {
  id: number;
  visitedAt: string;
  rating: number | null;
  notes: string | null;
  drinks: Drink[];
}

export interface Photo {
  id: number;
  url: string;
  caption: string | null;
  createdAt: string;
  visitedAt?: string | null;
  pub?: { slug: string; name: string; locality: string; country: string };
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: string;
  tier: "bronze" | "silver" | "gold" | "legendary";
  progress: number;
  target: number;
  unlocked: boolean;
  unlockedAt: string | null;
}

export interface Rank {
  title: string;
  next: { title: string; at: number } | null;
}
