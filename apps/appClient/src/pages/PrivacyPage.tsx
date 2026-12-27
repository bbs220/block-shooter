import { Link } from "react-router";
import { Shield } from "lucide-react";
import AppShell from "../layout/AppShell";

const PrivacyPage = () => {
  return (
    <AppShell>
      <div className="max-w-3xl flex flex-col gap-6 font-mono">
        <div className="border-b-2 border-white/15 pb-4">
          <h1 className="flex items-center gap-3 text-2xl sm:text-3xl font-black uppercase tracking-widest">
            <Shield className="w-6 h-6 text-marathon-accent" />
            Privacy Policy
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Last updated: December 28, 2026
          </p>
        </div>

        <div className="bg-black/50 border-4 border-white/15 p-6 flex flex-col gap-6 text-sm text-gray-300 leading-relaxed">
          <section className="flex flex-col gap-2">
            <h2 className="text-xs font-black uppercase tracking-widest text-white">
              1. Information We Collect
            </h2>
            <p>
              When you create an account, we store your email address, display
              callsign, and a securely hashed password. While you play, we store
              your in-game preferences (sensitivity, FOV, audio levels, crosshair
              color) and match statistics (kills, deaths, wins, XP, and weapon
              stats). Guest sessions only store a temporary anonymous session
              identifier.
            </p>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-xs font-black uppercase tracking-widest text-white">
              2. How We Use Information
            </h2>
            <p>
              We use this data solely to operate the game, authenticate your
              account, synchronize settings across devices, power career stats
              and leaderboards, and keep multiplayer matches secure and fair.
            </p>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-xs font-black uppercase tracking-widest text-white">
              3. Cookies & Local Storage
            </h2>
            <p>
              We use essential session cookies for authentication and browser
              local storage to remember guest settings and preferences. We do
              not use third-party advertising trackers or sell personal data.
            </p>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-xs font-black uppercase tracking-widest text-white">
              4. Data Deletion & Your Rights
            </h2>
            <p>
              You can update your callsign, email, or password, or permanently
              delete your account and associated data at any time from your{" "}
              <Link to="/profile" className="text-marathon-accent underline">
                Profile
              </Link>{" "}
              page.
            </p>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-xs font-black uppercase tracking-widest text-white">
              5. Security & Changes
            </h2>
            <p>
              We take reasonable technical measures to protect stored data, but
              no online service is completely immune to risk. We may update this
              policy from time to time; continued use of the service after
              changes take effect constitutes acceptance of the revised policy.
            </p>
          </section>
        </div>

        <Link
          to="/terms"
          className="text-xs font-black uppercase tracking-widest text-gray-400 hover:text-white w-fit"
        >
          View Terms of Service â†’
        </Link>
      </div>
    </AppShell>
  );
};

export default PrivacyPage;
