import type { ReactNode } from "react";
import { Link } from "react-router";
import { Lock } from "lucide-react";
import HubLayout from "../layout/HubLayout";
import { useSession } from "../lib/authClient";

type AccountGateProps = {
  feature: string;
  children: ReactNode;
  withLayout?: boolean;
};

const isGuestUser = (user: unknown): boolean =>
  Boolean(
    user &&
      typeof user === "object" &&
      "isAnonymous" in user &&
      (user as { isAnonymous?: boolean }).isAnonymous,
  );

const AccountGate = ({
  feature,
  children,
  withLayout = false,
}: AccountGateProps) => {
  const { data: session, isPending } = useSession();
  const user = session?.user;
  const isAllowed = Boolean(user && !isGuestUser(user));

  if (isAllowed) {
    return <>{children}</>;
  }

  const content = (
    <div className="flex-1 flex items-center justify-center p-6 font-mono">
      <div className="w-full max-w-md bg-black/60 border-4 border-white/20 p-8 flex flex-col items-center text-center gap-4 min-h-56 justify-center">
        {isPending ? (
          <div className="h-6 w-40 bg-white/10" />
        ) : (
          <>
            <Lock className="w-8 h-8 text-gray-300" />
            <h1 className="text-xl font-black uppercase tracking-widest text-white">
              {feature} Locked
            </h1>
            <p className="text-xs text-gray-400 leading-relaxed">
              Sign in or create a free account to access {feature.toLowerCase()}.
              Guest sessions do not have access.
            </p>
            <Link
              to="/"
              className="mt-2 px-6 py-3 bg-white text-black hover:bg-gray-200 font-black uppercase tracking-widest text-xs transition-colors"
            >
              Back to Home
            </Link>
          </>
        )}
      </div>
    </div>
  );

  if (withLayout) {
    return <HubLayout>{content}</HubLayout>;
  }

  return content;
};

export default AccountGate;
