import { createBrowserRouter } from "react-router";
import App from "./App";
import LayoutState from "./layout/LayoutState";
import GamePage from "./pages/GamePage";
import RangePage from "./pages/RangePage";
import WelcomePage from "./pages/WelcomePage";
import SettingsPage from "./pages/SettingsPage";
import ProfilePage from "./pages/ProfilePage";
import LobbiesPage from "./pages/LobbiesPage";
import LoadoutPage from "./pages/LoadoutPage";
import ShopPage from "./pages/ShopPage";
import SocialPage from "./pages/SocialPage";
import CareerPage from "./pages/CareerPage";
import LeaderboardsPage from "./pages/LeaderboardsPage";
import PrivacyPage from "./pages/PrivacyPage";
import TermsPage from "./pages/TermsPage";
import ChangelogPage from "./pages/ChangelogPage";
import NotFoundPage from "./pages/NotFoundPage";
import RouteErrorPage from "./pages/RouteErrorPage";

export const primaryRouter = createBrowserRouter([
  {
    element: <App />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        path: "/",
        element: <WelcomePage />,
      },
      {
        path: "/play",
        element: (
          <LayoutState>
            {/* this page mounts the 3d canvas and network manager */}
            <GamePage />
          </LayoutState>
        ),
      },
      {
        path: "/range",
        element: (
          <LayoutState>
            <RangePage />
          </LayoutState>
        ),
      },
      {
        path: "/lobbies",
        element: <LobbiesPage />,
      },
      {
        path: "/loadout",
        element: <LoadoutPage />,
      },
      {
        path: "/shop",
        element: <ShopPage />,
      },
      {
        path: "/social",
        element: <SocialPage />,
      },
      {
        path: "/settings",
        element: <SettingsPage />,
      },
      {
        path: "/profile",
        element: <ProfilePage />,
      },
      {
        path: "/career",
        element: <CareerPage />,
      },
      {
        path: "/leaderboards",
        element: <LeaderboardsPage />,
      },
      {
        path: "/privacy",
        element: <PrivacyPage />,
      },
      {
        path: "/terms",
        element: <TermsPage />,
      },
      {
        path: "/changelog",
        element: <ChangelogPage />,
      },
      {
        path: "*",
        element: <NotFoundPage />,
      },
    ],
  },
]);
