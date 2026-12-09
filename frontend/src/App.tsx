import { useEffect, useState } from "react";
import { MarketingLayout } from "./components/MarketingLayout";
import { DashboardPage } from "./pages/DashboardPage";
import { DocsPage } from "./pages/DocsPage";
import { DownloadPage } from "./pages/DownloadPage";
import { LandingPage } from "./pages/LandingPage";
import { LegalPage } from "./pages/LegalPage";
import { PrivacyPage } from "./pages/PrivacyPage";
import { SecurityPage } from "./pages/SecurityPage";

export function App() {
  const [route, setRoute] = useState<string>(() => window.location.pathname || "/");

  useEffect(() => {
    const onPop = () => setRoute(window.location.pathname || "/");
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigate = (to: string) => {
    if (window.location.pathname !== to) {
      window.history.pushState({}, "", to);
      setRoute(to);
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    }
  };

  if (route.startsWith("/app")) {
    return <DashboardPage onBackLanding={() => navigate("/")} />;
  }

  let page = <LandingPage onLaunchConsole={() => navigate("/app")} onNavigate={navigate} />;
  if (route.startsWith("/download")) page = <DownloadPage />;
  else if (route.startsWith("/security")) page = <SecurityPage />;
  else if (route.startsWith("/docs")) page = <DocsPage />;
  else if (route.startsWith("/privacy")) page = <PrivacyPage />;
  else if (route.startsWith("/legal") || route.startsWith("/terms")) page = <LegalPage />;

  return (
    <MarketingLayout currentPath={route} onNavigate={navigate}>
      {page}
    </MarketingLayout>
  );
}

export default App;
