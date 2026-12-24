
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { FestProvider, useFest } from "./context/festcontext";
import Layout from "./components/layout";

import HomePage from "./Pages/HomePage";
import TeamsPage from "./Pages/TeamsPage";
import EventsPage from "./Pages/EventsPage";
import LeaderboardPage from "./Pages/LeaderboardPage";
import OfficialsPage from "./Pages/OfficialsPage";
import PhotoStudioPage from "./Pages/PhotoStudioPage";
import AdminPage from "./Pages/AdminPage";
import LivePage from "./Pages/LivePage";
import LaunchPage from "./Pages/LaunchPage";
import TeamDashboard from "./Pages/TeamDashboard";

function LoadingPage() {
  return (
    <main className="iqdam-loader">
      <div className="iqdam-loader__content">
        <div className="iqdam-loader__logo">
          <div className="iqdam-loader__water" />
        </div>

        <div className="iqdam-loader__identity">
          <strong>IQDAM<span>.</span></strong>
          <span>PROGRESS WITH PURPOSE</span>
        </div>

        <p className="iqdam-loader__status">Preparing your experience</p>

        <div className="iqdam-loader__progress">
          <span />
        </div>
      </div>
    </main>
  );
}

function MaintenancePage() {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        padding: "24px",
        background: "#E5E8CE",
        color: "#24352B",
      }}
    >
      <div style={{ maxWidth: "560px" }}>
        <p style={{ letterSpacing: "4px", fontSize: "12px", fontWeight: "700", color: "#789575" }}>
          IQDAM · KIC
        </p>

        <h1 style={{ fontSize: "clamp(32px, 6vw, 52px)", margin: "18px 0" }}>
          We're updating things.
        </h1>

        <p style={{ fontSize: "16px", lineHeight: "1.8", opacity: 0.8 }}>
          The website is temporarily unavailable while our team updates
          the festival results. Please check back soon.
        </p>

        <p style={{ marginTop: "32px", fontSize: "12px", opacity: 0.6 }}>
          Thank you for your patience.
        </p>
      </div>
    </main>
  );
}

function AppRoutes() {
  const location = useLocation();
  const { settings, initialLoadComplete } = useFest();

  if (!initialLoadComplete) {
    return <LoadingPage />;
  }

  if (settings?.maintenance_mode && location.pathname !== "/admin") {
    return <MaintenancePage />;
  }

  return (
    <Routes>
      <Route path="/launch" element={<LaunchPage />} />

      <Route element={<Layout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/teams" element={<TeamsPage />} />
        <Route path="/events" element={<EventsPage />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="/officials" element={<OfficialsPage />} />
        <Route path="/studio" element={<PhotoStudioPage />} />
        <Route path="/live" element={<LivePage />} />
        <Route path="/team-login" element={<TeamDashboard />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

function App() {
  return (
    <FestProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </FestProvider>
  );
}

export default App;
