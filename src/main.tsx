import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import "./index.css";
import { AuthProvider, useAuth } from "./lib/auth";
import { Layout } from "./components/Layout";
import { Spinner } from "./components/ui";
import Landing from "./pages/Landing";
import { Login, Register } from "./pages/Auth";
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Pubs = lazy(() => import("./pages/Pubs"));
const PubDetail = lazy(() => import("./pages/PubDetail"));
const CheckIn = lazy(() => import("./pages/CheckIn"));
const Gallery = lazy(() => import("./pages/Gallery"));
const Achievements = lazy(() => import("./pages/Achievements"));
const Leaderboard = lazy(() => import("./pages/Leaderboard"));
const Profile = lazy(() => import("./pages/Profile"));
const SettingsPage = lazy(() => import("./pages/Settings"));
const AddPub = lazy(() => import("./pages/AddPub"));

const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1 } } });

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <>{children}</>;
}

function Home() {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  return user ? <Navigate to="/dashboard" replace /> : <Landing />;
}

function NotFound() {
  return (
    <div className="py-24 text-center">
      <div className="text-6xl">🍺</div>
      <h1 className="mt-4 text-3xl font-bold">This pub's closed</h1>
      <p className="mt-2 text-ink/60">We couldn't find that page.</p>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<Spinner />}>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="login" element={<Login />} />
              <Route path="register" element={<Register />} />
              <Route path="pubs" element={<Pubs />} />
              <Route path="pubs/:slug" element={<PubDetail />} />
              <Route path="leaderboard" element={<Leaderboard />} />
              <Route path="u/:username" element={<Profile />} />
              <Route path="dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
              <Route path="check-in" element={<RequireAuth><CheckIn /></RequireAuth>} />
              <Route path="gallery" element={<RequireAuth><Gallery /></RequireAuth>} />
              <Route path="achievements" element={<RequireAuth><Achievements /></RequireAuth>} />
              <Route path="settings" element={<RequireAuth><SettingsPage /></RequireAuth>} />
              <Route path="pubs/new" element={<RequireAuth><AddPub /></RequireAuth>} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);
