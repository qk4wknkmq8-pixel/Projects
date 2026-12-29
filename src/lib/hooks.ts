import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import type { Pub } from "./types";

export function usePubs() {
  return useQuery({ queryKey: ["pubs"], queryFn: () => api<{ pubs: Pub[] }>("/api/pubs"), select: (d) => d.pubs, staleTime: 60_000 });
}
