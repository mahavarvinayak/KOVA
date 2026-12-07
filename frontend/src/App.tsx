import { useEffect, useState } from "react";
import { LandingPage } from "./pages/LandingPage";
import { DashboardPage } from "./pages/DashboardPage";

export function App() {
  const [route, setRoute] = useState<string>(() => window.location.pathname);

  useEffect(() => {
    const onPop = () => setRoute(window.location.pathname);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigate = (to: string) => {
    if (window.location.pathname !== to) {
      window.history.pushState({}, "", to);
      setRoute(to);
    }
  };

  if (route.startsWith("/app")) {
    return <DashboardPage onBackLanding={() => navigate("/")} />;
  }
  return <LandingPage onLaunchConsole={() => navigate("/app")} />;
}

export default App;
