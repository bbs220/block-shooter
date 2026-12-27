import { Link } from "react-router";
import { FileText } from "lucide-react";
import AppShell from "../layout/AppShell";

const TermsPage = () => {
  return (
    <AppShell>
      <div className="max-w-3xl flex flex-col gap-6 font-mono">
        <div className="border-b-2 border-white/15 pb-4">
          <h1 className="flex items-center gap-3 text-2xl sm:text-3xl font-black uppercase tracking-widest">
            <FileText className="w-6 h-6 text-marathon-accent" />
            Terms of Service
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Last updated: December 28, 2026
          </p>
        </div>

        <div className="bg-black/50 border-4 border-white/15 p-6 flex flex-col gap-6 text-sm text-gray-300 leading-relaxed">
          <section className="flex flex-col gap-2">
            <h2 className="text-xs font-black uppercase tracking-widest text-white">
              1. Acceptance of Terms
            </h2>
            <p>
              By accessing or playing Block Shooter, you agree to be bound by
              these Terms of Service. If you do not agree, do not use the
              service.
            </p>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-xs font-black uppercase tracking-widest text-white">
              2. Accounts & Responsibility
            </h2>
            <p>
              You are responsible for keeping your login credentials secure and
              for all activity under your account. Do not share your password or
              impersonate other players.
            </p>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-xs font-black uppercase tracking-widest text-white">
              3. Fair Play & Conduct
            </h2>
            <p>
              Cheating, exploiting bugs, automating gameplay, attempting to
              disrupt servers, or posting abusive, harassing, or illegal content
              in chat is prohibited. We may suspend or terminate accounts that
              violate these rules.
            </p>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-xs font-black uppercase tracking-widest text-white">
              4. Availability & Virtual Progress
            </h2>
            <p>
              Stats, XP, unlocks, and game modes may be updated, reset, or
              removed as the game evolves. Virtual progress has no monetary
              value.
            </p>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-xs font-black uppercase tracking-widest text-white">
              5. Disclaimer & Limitation of Liability
            </h2>
            <p>
              Block Shooter is provided &ldquo;as is&rdquo; and &ldquo;as
              available&rdquo; without warranties of any kind. To the fullest
              extent permitted by law, the operators are not liable for any
              indirect, incidental, or consequential damages arising from your
              use of the service.
            </p>
          </section>
        </div>

        <Link
          to="/privacy"
          className="text-xs font-black uppercase tracking-widest text-gray-400 hover:text-white w-fit"
        >
          View Privacy Policy â†’
        </Link>
      </div>
    </AppShell>
  );
};

export default TermsPage;
