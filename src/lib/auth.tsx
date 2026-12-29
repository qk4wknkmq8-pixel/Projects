import { createContext, useContext, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import type { User } from "./types";

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (login: string, password: string) => Promise<void>;
  register: (data: { username: string; email: string; password: string; displayName?: string }) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (u: User) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const me = useQuery({ queryKey: ["me"], queryFn: () => api<{ user: User | null }>("/api/auth/me"), staleTime: Infinity });

  const afterAuth = (user: User | null) => {
    // Drop the previous account's cached data, but keep the "me" query itself so its observers stay attached.
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" });
    qc.setQueryData(["me"], { user });
  };

  const value: AuthState = {
    user: me.data?.user ?? null,
    loading: me.isLoading,
    login: async (login, password) => afterAuth((await api<{ user: User }>("/api/auth/login", { method: "POST", json: { login, password } })).user),
    register: async (data) => afterAuth((await api<{ user: User }>("/api/auth/register", { method: "POST", json: data })).user),
    logout: async () => {
      await api("/api/auth/logout", { method: "POST" });
      afterAuth(null);
    },
    setUser: (user) => qc.setQueryData(["me"], { user }),
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
