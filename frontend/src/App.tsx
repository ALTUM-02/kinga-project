import type { ReactNode } from "react";
import Layout from "./components/Layout";
import Toast from "./components/Toast";
import { AuthProvider } from "./context/AuthContext";
import { matchPath, Router, useRouter, Link } from "./lib/router";
import AccountPage from "./pages/AccountPage";
import AppPage from "./pages/AppPage";
import EmailPage from "./pages/EmailPage";
import FilePage from "./pages/FilePage";
import GamePage from "./pages/GamePage";
import HistoryPage from "./pages/HistoryPage";
import LearnPage from "./pages/LearnPage";
import LinkPage from "./pages/LinkPage";
import Overview from "./pages/Overview";
import PasswordPage from "./pages/PasswordPage";
import PatternPage from "./pages/PatternPage";
import QrPage from "./pages/QrPage";
import ScanDetailPage from "./pages/ScanDetailPage";
import SmsPage from "./pages/SmsPage";

const ROUTES: Record<string, () => ReactNode> = {
  "/": () => <Overview />,
  "/email": () => <EmailPage />,
  "/sms": () => <SmsPage />,
  "/link": () => <LinkPage />,
  "/qr": () => <QrPage />,
  "/app": () => <AppPage />,
  "/file": () => <FilePage />,
  "/password": () => <PasswordPage />,
  "/pattern": () => <PatternPage />,
  "/game": () => <GamePage />,
  "/history": () => <HistoryPage />,
  "/learn": () => <LearnPage />,
  "/account": () => <AccountPage />,
};

function Routes() {
  const { path } = useRouter();
  const clean = path.length > 1 ? path.replace(/\/+$/, "") : path;
  const page = ROUTES[clean];
  if (page) return <div key={clean}>{page()}</div>;
  const detail = matchPath("/history/:id", clean);
  if (detail) return <ScanDetailPage key={detail.id} id={detail.id} />;
  return (
    <section>
      <div className="vh"><h1>Page not found</h1><p>That page doesn't exist.</p></div>
      <Link className="btn" to="/">Go to overview</Link>
    </section>
  );
}

export default function App() {
  return (
    <Router>
      <AuthProvider>
        <Layout>
          <Routes />
        </Layout>
        <Toast />
      </AuthProvider>
    </Router>
  );
}
